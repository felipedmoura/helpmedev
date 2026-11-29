package brasilapi

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

const cepJSON = `{"cep":"01001000","state":"SP","city":"São Paulo","neighborhood":"Sé","street":"Praça da Sé","service":"open-cep","ibge":{"city":"3550308","state":"35"},"location":{"type":"Point","coordinates":{"longitude":"-46.63611","latitude":"-23.5475"}}}`

const cnpjJSON = `{"cnpj":"00000000000191","razao_social":"BANCO DO BRASIL SA","nome_fantasia":"DIRECAO GERAL","descricao_situacao_cadastral":"ATIVA","data_situacao_cadastral":"2005-11-03","descricao_motivo_situacao_cadastral":"SEM MOTIVO","data_inicio_atividade":"1966-08-01","descricao_identificador_matriz_filial":"MATRIZ","natureza_juridica":"Sociedade de Economia Mista","porte":"DEMAIS","capital_social":120000000000,"cnae_fiscal":6422100,"cnae_fiscal_descricao":"Bancos múltiplos, com carteira comercial","cnaes_secundarios":[{"codigo":6499999,"descricao":"Outras atividades"},{"codigo":0,"descricao":""}],"descricao_tipo_de_logradouro":"QUADRA","logradouro":"SAUN QUADRA 5 LOTE B","numero":"S/N","complemento":"ANDAR 1","bairro":"ASA NORTE","municipio":"BRASILIA","uf":"DF","cep":"70040912","ddd_telefone_1":"6134939002","email":"SECEX@BB.COM.BR","opcao_pelo_simples":false,"opcao_pelo_mei":null,"qsa":[{"nome_socio":"FULANO DE TAL","qualificacao_socio":"Diretor","data_entrada_sociedade":"2023-05-17","faixa_etaria":"Entre 41 a 50 anos","cnpj_cpf_do_socio":"***550179**"}]}`

func newService(t *testing.T) *Service {
	t.Helper()

	mux := http.NewServeMux()
	mux.HandleFunc("/api/cep/v2/01001000", func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte(cepJSON)) })
	mux.HandleFunc("/api/cep/v2/99999999", func(w http.ResponseWriter, _ *http.Request) { http.NotFound(w, nil) })
	mux.HandleFunc("/api/cep/v2/11111111", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusTooManyRequests) })
	mux.HandleFunc("/api/cnpj/v1/00000000000191", func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte(cnpjJSON)) })
	mux.HandleFunc("/api/cnpj/v1/11222333000181", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusBadRequest) })

	server := httptest.NewTLSServer(mux)
	t.Cleanup(server.Close)

	return NewService(Config{Client: server.Client(), BaseURL: server.URL + "/api/"})
}

func TestCEP(t *testing.T) {
	service := newService(t)

	result, err := service.CEP(context.Background(), "01001-000")
	if err != nil {
		t.Fatal(err)
	}

	want := CEPResult{CEP: "01001000", State: "SP", City: "São Paulo", Neighborhood: "Sé", Street: "Praça da Sé", IBGECity: "3550308", Latitude: "-23.5475", Longitude: "-46.63611", Source: "open-cep"}
	if result != want {
		t.Fatalf("got %+v", result)
	}

	for input, wantErr := range map[string]error{"99999-999": ErrNotFound, "11111111": ErrUpstream, "123": ErrInvalidCEP, "abcdefgh": ErrInvalidCEP} {
		if _, err := service.CEP(context.Background(), input); !errors.Is(err, wantErr) {
			t.Errorf("%s: got %v, want %v", input, err, wantErr)
		}
	}
}

func TestCNPJ(t *testing.T) {
	service := newService(t)

	result, err := service.CNPJ(context.Background(), "00.000.000/0001-91")
	if err != nil {
		t.Fatal(err)
	}

	if result.LegalName != "BANCO DO BRASIL SA" || result.Status != "ATIVA" || result.Branch != "MATRIZ" || result.Email != "secex@bb.com.br" {
		t.Fatalf("got %+v", result)
	}
	if result.MainActivity == nil || result.MainActivity.Code != "6422100" {
		t.Fatalf("main activity %+v", result.MainActivity)
	}
	if len(result.SecondaryActivities) != 1 || result.SecondaryActivities[0].Code != "6499999" {
		t.Fatalf("secondary %+v", result.SecondaryActivities)
	}
	if result.Address.Street != "QUADRA SAUN QUADRA 5 LOTE B" || result.Address.CEP != "70040912" {
		t.Fatalf("address %+v", result.Address)
	}
	if len(result.Partners) != 1 || result.Partners[0] != (Partner{Name: "FULANO DE TAL", Role: "Diretor", Since: "2023-05-17", AgeRange: "Entre 41 a 50 anos"}) {
		t.Fatalf("partners %+v", result.Partners)
	}
	if result.Simples == nil || *result.Simples || result.MEI != nil || result.ShareCapital == nil {
		t.Fatalf("flags %+v %+v %+v", result.Simples, result.MEI, result.ShareCapital)
	}

	if _, err := service.CNPJ(context.Background(), "11.222.333/0001-81"); !errors.Is(err, ErrNotFound) {
		t.Errorf("400 should be not found, got %v", err)
	}
	if _, err := service.CNPJ(context.Background(), "11.222.333/0001-82"); !errors.Is(err, ErrInvalidCNPJ) {
		t.Errorf("bad check digit, got %v", err)
	}
}

func TestNormalizeCNPJ(t *testing.T) {
	cases := map[string]bool{
		"11222333000181":     true,
		"11.222.333/0001-81": true,
		// Alphanumeric CNPJ example published by the Receita Federal.
		"12.ABC.345/01DE-35": true,
		"12ABC34501DE36":     false,
		"00000000000000":     false,
		"1122233300018":      false,
	}

	for input, valid := range cases {
		if _, err := NormalizeCNPJ(input); (err == nil) != valid {
			t.Errorf("%s: valid=%v, err=%v", input, valid, err)
		}
	}
}
