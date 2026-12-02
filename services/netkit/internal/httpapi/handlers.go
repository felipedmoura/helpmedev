package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"helpmedev/netkit/internal/brasilapi"
	"helpmedev/netkit/internal/dns"
	"helpmedev/netkit/internal/fetch"
	"helpmedev/netkit/internal/rdap"
	"helpmedev/netkit/internal/sitefiles"
	"helpmedev/netkit/internal/tlscheck"
	"helpmedev/netkit/internal/webinspect"
)

type handlers struct {
	logger *slog.Logger
	dns    DNSLookuper
	web    WebInspector
	rdap   DomainLooker
	br     BrazilLooker
	fetch  ContentFetcher
	tls    TLSChecker
	site   SiteReader
}

type lookupRequest struct {
	Hostname string           `json:"hostname"`
	Types    []dns.RecordType `json:"types"`
}

type reverseRequest struct {
	IP string `json:"ip"`
}

func (h *handlers) reverseDNS(w http.ResponseWriter, r *http.Request) {
	var req reverseRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with ip")

		return
	}

	result, err := h.dns.Reverse(r.Context(), req.IP)

	switch {
	case errors.Is(err, dns.ErrInvalidIP):
		writeError(w, http.StatusBadRequest, "invalid_ip", err.Error())
	case err != nil:
		h.logger.ErrorContext(r.Context(), "reverse dns failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "lookup failed")
	default:
		writeJSON(w, http.StatusOK, result)
	}
}

type inspectRequest struct {
	URL string `json:"url"`
}

func (h *handlers) inspectWeb(w http.ResponseWriter, r *http.Request) {
	var req inspectRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with url")

		return
	}

	result, err := h.web.Inspect(r.Context(), req.URL)

	switch {
	case errors.Is(err, webinspect.ErrInvalidURL):
		writeError(w, http.StatusBadRequest, "invalid_url", err.Error())
	case err != nil:
		h.logger.ErrorContext(r.Context(), "web inspection failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "inspection failed")
	default:
		writeJSON(w, http.StatusOK, result)
	}
}

type tlsRequest struct {
	Host string `json:"host"`
	Port int    `json:"port"`
}

// checkTLS never logs the host: it is user input.
func (h *handlers) checkTLS(w http.ResponseWriter, r *http.Request) {
	var req tlsRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with host and optional port")

		return
	}

	result, err := h.tls.Check(r.Context(), req.Host, req.Port)

	switch {
	case errors.Is(err, tlscheck.ErrInvalidTarget):
		writeError(w, http.StatusBadRequest, "invalid_target", err.Error())
	case err != nil:
		h.logger.ErrorContext(r.Context(), "tls check failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "check failed")
	default:
		writeJSON(w, http.StatusOK, result)
	}
}

// readSiteFiles never logs the URL or any body: both are user data.
func (h *handlers) readSiteFiles(w http.ResponseWriter, r *http.Request) {
	var req inspectRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with url")

		return
	}

	result, err := h.site.Read(r.Context(), req.URL)

	switch {
	case errors.Is(err, sitefiles.ErrInvalidURL):
		writeError(w, http.StatusBadRequest, "invalid_url", err.Error())
	case err != nil:
		h.logger.ErrorContext(r.Context(), "site files failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "read failed")
	default:
		writeJSON(w, http.StatusOK, result)
	}
}

type rdapRequest struct {
	Domain string `json:"domain"`
}

func (h *handlers) lookupRDAP(w http.ResponseWriter, r *http.Request) {
	var req rdapRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with domain")

		return
	}

	result, err := h.rdap.Lookup(r.Context(), req.Domain)

	switch {
	case errors.Is(err, rdap.ErrInvalidDomain):
		writeError(w, http.StatusBadRequest, "invalid_domain", err.Error())
	case errors.Is(err, rdap.ErrUnsupportedTLD):
		writeError(w, http.StatusUnprocessableEntity, "unsupported_tld", err.Error())
	case errors.Is(err, rdap.ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", err.Error())
	case errors.Is(err, rdap.ErrUpstream):
		writeError(w, http.StatusBadGateway, "registry_unavailable", err.Error())
	case err != nil:
		h.logger.ErrorContext(r.Context(), "rdap lookup failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "lookup failed")
	default:
		writeJSON(w, http.StatusOK, result)
	}
}

type cepRequest struct {
	CEP string `json:"cep"`
}

func (h *handlers) lookupCEP(w http.ResponseWriter, r *http.Request) {
	var req cepRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with cep")

		return
	}

	result, err := h.br.CEP(r.Context(), req.CEP)
	if err == nil {
		writeJSON(w, http.StatusOK, result)

		return
	}

	h.writeBrazilError(w, r, err, brasilapi.ErrInvalidCEP, "invalid_cep")
}

type cnpjRequest struct {
	CNPJ string `json:"cnpj"`
}

func (h *handlers) lookupCNPJ(w http.ResponseWriter, r *http.Request) {
	var req cnpjRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with cnpj")

		return
	}

	result, err := h.br.CNPJ(r.Context(), req.CNPJ)
	if err == nil {
		writeJSON(w, http.StatusOK, result)

		return
	}

	h.writeBrazilError(w, r, err, brasilapi.ErrInvalidCNPJ, "invalid_cnpj")
}

func (h *handlers) writeBrazilError(w http.ResponseWriter, r *http.Request, err, invalid error, invalidCode string) {
	switch {
	case errors.Is(err, invalid):
		writeError(w, http.StatusBadRequest, invalidCode, err.Error())
	case errors.Is(err, brasilapi.ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", err.Error())
	case errors.Is(err, brasilapi.ErrUpstream):
		h.logger.WarnContext(r.Context(), "brasilapi unavailable", "error", err)
		writeError(w, http.StatusBadGateway, "upstream_unavailable", err.Error())
	default:
		h.logger.ErrorContext(r.Context(), "brazil lookup failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "lookup failed")
	}
}

type fetchRequest struct {
	URL          string   `json:"url"`
	AllowedHosts []string `json:"allowed_hosts"`
	Accept       string   `json:"accept"`
	Headers      struct {
		Authorization   string `json:"authorization"`
		IfNoneMatch     string `json:"if_none_match"`
		IfModifiedSince string `json:"if_modified_since"`
	} `json:"headers"`
}

// fetchSource never logs the request: it may carry a credential and names a source URL.
func (h *handlers) fetchSource(w http.ResponseWriter, r *http.Request) {
	var req fetchRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with url and allowed_hosts")

		return
	}

	result, err := h.fetch.Fetch(r.Context(), fetch.Request{
		URL:          req.URL,
		AllowedHosts: req.AllowedHosts,
		Accept:       req.Accept,
		Headers: fetch.Headers{
			Authorization:   req.Headers.Authorization,
			IfNoneMatch:     req.Headers.IfNoneMatch,
			IfModifiedSince: req.Headers.IfModifiedSince,
		},
	})

	var upstream *fetch.UpstreamError

	switch {
	case err == nil:
		writeJSON(w, http.StatusOK, result)
	case errors.Is(err, fetch.ErrInvalidRequest):
		writeError(w, http.StatusBadRequest, "invalid_request", err.Error())
	case errors.Is(err, fetch.ErrHostNotAllowed):
		writeError(w, http.StatusBadRequest, "host_not_allowed", err.Error())
	case errors.Is(err, fetch.ErrTooLarge):
		writeError(w, http.StatusBadGateway, "response_too_large", err.Error())
	case errors.Is(err, fetch.ErrUnsupportedContent):
		writeError(w, http.StatusBadGateway, "unsupported_content_type", err.Error())
	case errors.As(err, &upstream):
		writeError(w, http.StatusBadGateway, "source_unavailable", upstream.Code)
	default:
		h.logger.ErrorContext(r.Context(), "fetch failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "fetch failed")
	}
}

func (h *handlers) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "up"})
}

func (h *handlers) lookupDNS(w http.ResponseWriter, r *http.Request) {
	var req lookupRequest

	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBodyBytes))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&req); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			writeError(w, http.StatusRequestEntityTooLarge, "payload_too_large", "request body is too large")

			return
		}
		writeError(w, http.StatusBadRequest, "invalid_request", "request body must be a JSON object with hostname and types")

		return
	}

	result, err := h.dns.Lookup(r.Context(), req.Hostname, req.Types)

	switch {
	case errors.Is(err, dns.ErrInvalidHostname):
		writeError(w, http.StatusBadRequest, "invalid_hostname", err.Error())
	case errors.Is(err, dns.ErrInvalidTypes):
		writeError(w, http.StatusBadRequest, "invalid_types", err.Error())
	case err != nil:
		h.logger.ErrorContext(r.Context(), "dns lookup failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "lookup failed")
	default:
		writeJSON(w, http.StatusOK, result)
	}
}

type errorBody struct {
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	var body errorBody
	body.Error.Code = code
	body.Error.Message = message
	writeJSON(w, status, body)
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
