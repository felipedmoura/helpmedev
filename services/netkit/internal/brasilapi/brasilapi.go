// Package brasilapi looks up public Brazilian records (postal codes and company registrations) through BrasilAPI.
// The CEP or CNPJ is sent to that third party, which the tools say openly (ADR 0021).
package brasilapi

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

const (
	// DefaultBaseURL is the public BrasilAPI endpoint.
	DefaultBaseURL = "https://brasilapi.com.br/api"
	maxBody        = 256 << 10
)

var (
	ErrInvalidCEP  = errors.New("cep must have 8 digits")
	ErrInvalidCNPJ = errors.New("cnpj must have 14 characters with valid check digits")
	ErrNotFound    = errors.New("no public record was found")
	ErrUpstream    = errors.New("the data source did not answer correctly")
)

// Config configures the service. Client must dial only public addresses in production.
type Config struct {
	Client  *http.Client
	BaseURL string
}

type Service struct {
	cfg Config
}

func NewService(cfg Config) *Service {
	if cfg.Client == nil {
		cfg.Client = &http.Client{Timeout: 8 * time.Second}
	}
	if cfg.BaseURL == "" {
		cfg.BaseURL = DefaultBaseURL
	}

	cfg.BaseURL = strings.TrimRight(cfg.BaseURL, "/")

	return &Service{cfg: cfg}
}

// CEPResult is the JSON contract of a postal code lookup.
type CEPResult struct {
	CEP          string `json:"cep"`
	State        string `json:"state"`
	City         string `json:"city"`
	Neighborhood string `json:"neighborhood,omitempty"`
	Street       string `json:"street,omitempty"`
	IBGECity     string `json:"ibge_city,omitempty"`
	Latitude     string `json:"latitude,omitempty"`
	Longitude    string `json:"longitude,omitempty"`
	Source       string `json:"source,omitempty"`
}

// Activity is a CNAE code and its description.
type Activity struct {
	Code        string `json:"code"`
	Description string `json:"description"`
}

// Partner is a member of the company's board (QSA), as published by the Receita Federal. Masked CPFs are dropped.
type Partner struct {
	Name     string `json:"name"`
	Role     string `json:"role,omitempty"`
	Since    string `json:"since,omitempty"`
	AgeRange string `json:"age_range,omitempty"`
}

// Address is the registered address.
type Address struct {
	Street     string `json:"street,omitempty"`
	Number     string `json:"number,omitempty"`
	Complement string `json:"complement,omitempty"`
	District   string `json:"district,omitempty"`
	City       string `json:"city,omitempty"`
	State      string `json:"state,omitempty"`
	CEP        string `json:"cep,omitempty"`
}

// CNPJResult is the JSON contract of a company lookup.
type CNPJResult struct {
	CNPJ                string     `json:"cnpj"`
	LegalName           string     `json:"legal_name"`
	TradeName           string     `json:"trade_name,omitempty"`
	Status              string     `json:"status,omitempty"`
	StatusDate          string     `json:"status_date,omitempty"`
	StatusReason        string     `json:"status_reason,omitempty"`
	OpenedOn            string     `json:"opened_on,omitempty"`
	Branch              string     `json:"branch,omitempty"`
	LegalNature         string     `json:"legal_nature,omitempty"`
	Size                string     `json:"size,omitempty"`
	ShareCapital        *float64   `json:"share_capital"`
	MainActivity        *Activity  `json:"main_activity"`
	SecondaryActivities []Activity `json:"secondary_activities"`
	Address             Address    `json:"address"`
	Phone               string     `json:"phone,omitempty"`
	Email               string     `json:"email,omitempty"`
	Simples             *bool      `json:"simples"`
	MEI                 *bool      `json:"mei"`
	Partners            []Partner  `json:"partners"`
}

// NormalizeCEP returns the 8 digits of a CEP, or an error.
func NormalizeCEP(value string) (string, error) {
	digits := strings.Map(func(r rune) rune {
		if r == '-' || r == '.' || r == ' ' {
			return -1
		}

		return r
	}, value)

	if len(digits) != 8 || strings.Trim(digits, "0123456789") != "" {
		return "", ErrInvalidCEP
	}

	return digits, nil
}

// NormalizeCNPJ returns the 14 characters of a CNPJ (numeric or alphanumeric) after checking its digits.
func NormalizeCNPJ(value string) (string, error) {
	cnpj := strings.ToUpper(strings.Map(func(r rune) rune {
		if r == '.' || r == '/' || r == '-' || r == ' ' {
			return -1
		}

		return r
	}, value))

	if len(cnpj) != 14 || strings.Trim(cnpj[:12], "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ") != "" || strings.Trim(cnpj[12:], "0123456789") != "" {
		return "", ErrInvalidCNPJ
	}
	if strings.Count(cnpj, cnpj[:1]) == 14 {
		return "", ErrInvalidCNPJ
	}
	if checkDigit(cnpj[:12]) != cnpj[12] || checkDigit(cnpj[:13]) != cnpj[13] {
		return "", ErrInvalidCNPJ
	}

	return cnpj, nil
}

// checkDigit is the modulo-11 digit of the CNPJ, where each character counts as its ASCII code minus 48.
func checkDigit(base string) byte {
	sum, weight := 0, 2

	for i := len(base) - 1; i >= 0; i-- {
		sum += int(base[i]-'0') * weight
		if weight++; weight > 9 {
			weight = 2
		}
	}

	if rest := sum % 11; rest >= 2 {
		return byte('0' + 11 - rest)
	}

	return '0'
}

type cepResponse struct {
	CEP          string `json:"cep"`
	State        string `json:"state"`
	City         string `json:"city"`
	Neighborhood string `json:"neighborhood"`
	Street       string `json:"street"`
	Service      string `json:"service"`
	IBGE         struct {
		City string `json:"city"`
	} `json:"ibge"`
	Location struct {
		Coordinates struct {
			Latitude  any `json:"latitude"`
			Longitude any `json:"longitude"`
		} `json:"coordinates"`
	} `json:"location"`
}

// CEP looks up a postal code.
func (s *Service) CEP(ctx context.Context, value string) (CEPResult, error) {
	cep, err := NormalizeCEP(value)
	if err != nil {
		return CEPResult{}, err
	}

	var body cepResponse
	if err := s.get(ctx, "/cep/v2/"+cep, &body); err != nil {
		return CEPResult{}, err
	}

	return CEPResult{
		CEP:          cep,
		State:        body.State,
		City:         body.City,
		Neighborhood: body.Neighborhood,
		Street:       body.Street,
		IBGECity:     body.IBGE.City,
		Latitude:     coordinate(body.Location.Coordinates.Latitude),
		Longitude:    coordinate(body.Location.Coordinates.Longitude),
		Source:       body.Service,
	}, nil
}

type cnpjResponse struct {
	CNPJ             string   `json:"cnpj"`
	RazaoSocial      string   `json:"razao_social"`
	NomeFantasia     string   `json:"nome_fantasia"`
	Situacao         string   `json:"descricao_situacao_cadastral"`
	DataSituacao     string   `json:"data_situacao_cadastral"`
	MotivoSituacao   string   `json:"descricao_motivo_situacao_cadastral"`
	InicioAtividade  string   `json:"data_inicio_atividade"`
	MatrizFilial     string   `json:"descricao_identificador_matriz_filial"`
	NaturezaJuridica string   `json:"natureza_juridica"`
	Porte            string   `json:"porte"`
	CapitalSocial    *float64 `json:"capital_social"`
	CNAE             any      `json:"cnae_fiscal"`
	CNAEDescricao    string   `json:"cnae_fiscal_descricao"`
	CNAEsSecundarios []struct {
		Codigo    any    `json:"codigo"`
		Descricao string `json:"descricao"`
	} `json:"cnaes_secundarios"`
	TipoLogradouro string `json:"descricao_tipo_de_logradouro"`
	Logradouro     string `json:"logradouro"`
	Numero         string `json:"numero"`
	Complemento    string `json:"complemento"`
	Bairro         string `json:"bairro"`
	Municipio      string `json:"municipio"`
	UF             string `json:"uf"`
	CEP            any    `json:"cep"`
	Telefone       string `json:"ddd_telefone_1"`
	Email          string `json:"email"`
	Simples        *bool  `json:"opcao_pelo_simples"`
	MEI            *bool  `json:"opcao_pelo_mei"`
	QSA            []struct {
		Nome         string `json:"nome_socio"`
		Qualificacao string `json:"qualificacao_socio"`
		Entrada      string `json:"data_entrada_sociedade"`
		FaixaEtaria  string `json:"faixa_etaria"`
	} `json:"qsa"`
}

// CNPJ looks up a company registration.
func (s *Service) CNPJ(ctx context.Context, value string) (CNPJResult, error) {
	cnpj, err := NormalizeCNPJ(value)
	if err != nil {
		return CNPJResult{}, err
	}

	var body cnpjResponse
	if err := s.get(ctx, "/cnpj/v1/"+cnpj, &body); err != nil {
		return CNPJResult{}, err
	}
	if body.RazaoSocial == "" {
		return CNPJResult{}, ErrUpstream
	}

	result := CNPJResult{
		CNPJ:                cnpj,
		LegalName:           body.RazaoSocial,
		TradeName:           body.NomeFantasia,
		Status:              body.Situacao,
		StatusDate:          body.DataSituacao,
		StatusReason:        body.MotivoSituacao,
		OpenedOn:            body.InicioAtividade,
		Branch:              body.MatrizFilial,
		LegalNature:         body.NaturezaJuridica,
		Size:                body.Porte,
		ShareCapital:        body.CapitalSocial,
		SecondaryActivities: []Activity{},
		Address: Address{
			Street:     strings.TrimSpace(body.TipoLogradouro + " " + body.Logradouro),
			Number:     body.Numero,
			Complement: body.Complemento,
			District:   body.Bairro,
			City:       body.Municipio,
			State:      body.UF,
			CEP:        scalar(body.CEP),
		},
		Phone:    strings.TrimSpace(body.Telefone),
		Email:    strings.ToLower(strings.TrimSpace(body.Email)),
		Simples:  body.Simples,
		MEI:      body.MEI,
		Partners: []Partner{},
	}

	if code := scalar(body.CNAE); code != "" {
		result.MainActivity = &Activity{Code: code, Description: body.CNAEDescricao}
	}
	for _, activity := range body.CNAEsSecundarios {
		if code := scalar(activity.Codigo); code != "" && code != "0" {
			result.SecondaryActivities = append(result.SecondaryActivities, Activity{Code: code, Description: activity.Descricao})
		}
	}
	for _, partner := range body.QSA {
		if partner.Nome != "" {
			result.Partners = append(result.Partners, Partner{Name: partner.Nome, Role: partner.Qualificacao, Since: partner.Entrada, AgeRange: partner.FaixaEtaria})
		}
	}

	return result, nil
}

func (s *Service) get(ctx context.Context, path string, target any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, s.cfg.BaseURL+path, nil)
	if err != nil {
		return ErrUpstream
	}

	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "HelpMeDev-BR/1.0")

	resp, err := s.cfg.Client.Do(req)
	if err != nil {
		return ErrUpstream
	}
	defer resp.Body.Close()

	switch {
	case resp.StatusCode == http.StatusNotFound || resp.StatusCode == http.StatusBadRequest:
		// BrasilAPI answers 400 for numbers it does not know how to look up, after our own validation passed.
		return ErrNotFound
	case resp.StatusCode != http.StatusOK:
		return fmt.Errorf("%w: status %d", ErrUpstream, resp.StatusCode)
	}

	if err := json.NewDecoder(io.LimitReader(resp.Body, maxBody)).Decode(target); err != nil {
		return ErrUpstream
	}

	return nil
}

// scalar renders numbers and strings the same way (BrasilAPI mixes them).
func scalar(value any) string {
	switch v := value.(type) {
	case string:
		return strings.TrimSpace(v)
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64)
	default:
		return ""
	}
}

func coordinate(value any) string {
	text := scalar(value)
	if _, err := strconv.ParseFloat(text, 64); err != nil {
		return ""
	}

	return text
}
