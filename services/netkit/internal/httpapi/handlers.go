package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"helpmedev/netkit/internal/dns"
	"helpmedev/netkit/internal/rdap"
	"helpmedev/netkit/internal/webinspect"
)

type handlers struct {
	logger *slog.Logger
	dns    DNSLookuper
	web    WebInspector
	rdap   DomainLooker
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
