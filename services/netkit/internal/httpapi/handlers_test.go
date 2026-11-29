package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"helpmedev/netkit/internal/brasilapi"
	"helpmedev/netkit/internal/dns"
	"helpmedev/netkit/internal/rdap"
	"helpmedev/netkit/internal/webinspect"
)

type stubLookuper struct {
	calls int
	panic bool
}

func (s *stubLookuper) Lookup(ctx context.Context, hostname string, types []dns.RecordType) (dns.Result, error) {
	s.calls++
	if s.panic {
		panic("boom")
	}

	return dns.NewService(stubResolver{}, "1.1.1.1:53", time.Second, 1).Lookup(ctx, hostname, types)
}

type stubResolver struct{ dns.Resolver }

func (stubResolver) LookupTXT(context.Context, string) ([]string, error) {
	return []string{"hello"}, nil
}

func (s *stubLookuper) Reverse(_ context.Context, ip string) (dns.ReverseResult, error) {
	if ip == "10.0.0.1" {
		return dns.ReverseResult{}, dns.ErrInvalidIP
	}

	return dns.ReverseResult{IP: ip, Status: dns.StatusOK, Names: []dns.PTRName{{Name: "one.one.one.one", Confirmed: true}}}, nil
}

func newTestHandler(lookuper DNSLookuper, token string) http.Handler {
	return NewHandler(slog.New(slog.NewJSONHandler(io.Discard, nil)), lookuper, nil, nil, nil, token)
}

func do(t *testing.T, handler http.Handler, method, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()

	req := httptest.NewRequest(method, path, strings.NewReader(body))
	for key, value := range headers {
		req.Header.Set(key, value)
	}

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	return rec
}

func errorCode(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()

	var body errorBody
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid error body %q: %v", rec.Body.String(), err)
	}

	return body.Error.Code
}

func TestHealth(t *testing.T) {
	rec := do(t, newTestHandler(&stubLookuper{}, "secret"), http.MethodGet, "/healthz", "", nil)

	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"status":"up"`) {
		t.Fatalf("unexpected health response %d %s", rec.Code, rec.Body.String())
	}
}

func TestLookupSuccess(t *testing.T) {
	handler := newTestHandler(&stubLookuper{}, "secret")
	rec := do(t, handler, http.MethodPost, "/v1/dns/lookup", `{"hostname":"example.com","types":["TXT"]}`, map[string]string{
		tokenHeader:     "secret",
		requestIDHeader: "api-request-1234",
	})

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get(requestIDHeader) != "api-request-1234" {
		t.Fatalf("request id not propagated: %q", rec.Header().Get(requestIDHeader))
	}

	var result dns.Result
	if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if result.Hostname != "example.com" || result.Results[0].Status != dns.StatusOK || result.Results[0].Records[0].Value != "hello" {
		t.Fatalf("unexpected result %+v", result)
	}
}

func TestLookupRejections(t *testing.T) {
	cases := map[string]struct {
		body    string
		token   string
		status  int
		code    string
		reaches bool
	}{
		"missing token":    {`{"hostname":"example.com","types":["A"]}`, "", http.StatusUnauthorized, "unauthorized", false},
		"wrong token":      {`{"hostname":"example.com","types":["A"]}`, "nope", http.StatusUnauthorized, "unauthorized", false},
		"malformed json":   {`{"hostname":`, "secret", http.StatusBadRequest, "invalid_request", false},
		"unknown field":    {`{"hostname":"example.com","types":["A"],"x":1}`, "secret", http.StatusBadRequest, "invalid_request", false},
		"too large":        {`{"hostname":"` + strings.Repeat("a", MaxBodyBytes) + `"}`, "secret", http.StatusRequestEntityTooLarge, "payload_too_large", false},
		"invalid host":     {`{"hostname":"redis","types":["A"]}`, "secret", http.StatusBadRequest, "invalid_hostname", true},
		"invalid types":    {`{"hostname":"example.com","types":[]}`, "secret", http.StatusBadRequest, "invalid_types", true},
		"unsupported type": {`{"hostname":"example.com","types":["PTR"]}`, "secret", http.StatusBadRequest, "invalid_types", true},
	}

	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			lookuper := &stubLookuper{}
			rec := do(t, newTestHandler(lookuper, "secret"), http.MethodPost, "/v1/dns/lookup", tc.body, map[string]string{tokenHeader: tc.token})

			if rec.Code != tc.status || errorCode(t, rec) != tc.code {
				t.Fatalf("got %d %s, want %d %s", rec.Code, rec.Body.String(), tc.status, tc.code)
			}
			if (lookuper.calls > 0) != tc.reaches {
				t.Fatalf("lookup called %d times, expected reaches=%v", lookuper.calls, tc.reaches)
			}
		})
	}
}

func TestTokenIsOptionalWhenUnset(t *testing.T) {
	rec := do(t, newTestHandler(&stubLookuper{}, ""), http.MethodPost, "/v1/dns/lookup", `{"hostname":"example.com","types":["TXT"]}`, nil)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
}

func TestPanicsBecome500(t *testing.T) {
	rec := do(t, newTestHandler(&stubLookuper{panic: true}, ""), http.MethodPost, "/v1/dns/lookup", `{"hostname":"example.com","types":["A"]}`, nil)

	if rec.Code != http.StatusInternalServerError || errorCode(t, rec) != "internal_error" {
		t.Fatalf("expected 500 internal_error, got %d %s", rec.Code, rec.Body.String())
	}
}

func TestUnsafeRequestIDIsReplaced(t *testing.T) {
	rec := do(t, newTestHandler(&stubLookuper{}, ""), http.MethodGet, "/healthz", "", map[string]string{requestIDHeader: "bad id"})

	if id := rec.Header().Get(requestIDHeader); id == "bad id" || len(id) != 32 {
		t.Fatalf("expected a generated id, got %q", id)
	}
}

type stubInspector struct{ gotURL string }

func (s *stubInspector) Inspect(_ context.Context, rawURL string) (webinspect.Result, error) {
	s.gotURL = rawURL

	if rawURL == "bad" {
		return webinspect.Result{}, webinspect.ErrInvalidURL
	}

	return webinspect.Result{URL: rawURL, FinalURL: rawURL, Hops: []webinspect.Hop{{URL: rawURL, Status: 200}}}, nil
}

func TestWebInspection(t *testing.T) {
	inspector := &stubInspector{}
	handler := NewHandler(slog.New(slog.NewJSONHandler(io.Discard, nil)), &stubLookuper{}, inspector, nil, nil, "secret")
	auth := map[string]string{"X-Internal-Token": "secret"}

	rec := do(t, handler, http.MethodPost, "/v1/web/inspect", `{"url":"https://example.org"}`, auth)
	if rec.Code != http.StatusOK || inspector.gotURL != "https://example.org" || !strings.Contains(rec.Body.String(), `"status":200`) {
		t.Fatalf("unexpected response %d %s", rec.Code, rec.Body.String())
	}

	if rec := do(t, handler, http.MethodPost, "/v1/web/inspect", `{"url":"bad"}`, auth); rec.Code != http.StatusBadRequest || errorCode(t, rec) != "invalid_url" {
		t.Errorf("invalid url: %d %s", rec.Code, rec.Body.String())
	}

	if rec := do(t, handler, http.MethodPost, "/v1/web/inspect", `{"url":"x","extra":1}`, auth); rec.Code != http.StatusBadRequest || errorCode(t, rec) != "invalid_request" {
		t.Errorf("unknown field: %d %s", rec.Code, rec.Body.String())
	}

	if rec := do(t, handler, http.MethodPost, "/v1/web/inspect", `{"url":"https://example.org"}`, nil); rec.Code != http.StatusUnauthorized {
		t.Errorf("missing token must be rejected, got %d", rec.Code)
	}
}

func TestWebInspectionRouteIsAbsentWithoutAnInspector(t *testing.T) {
	rec := do(t, newTestHandler(&stubLookuper{}, ""), http.MethodPost, "/v1/web/inspect", `{"url":"https://example.org"}`, nil)

	if rec.Code != http.StatusNotFound && rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("got %d", rec.Code)
	}
}

type stubRegistry struct{ err error }

func (s stubRegistry) Lookup(_ context.Context, domain string) (rdap.Result, error) {
	return rdap.Result{Domain: domain, Status: []string{"active"}, Nameservers: []string{}}, s.err
}

func TestRDAPErrorsMapToStableCodes(t *testing.T) {
	cases := map[string]struct {
		err    error
		status int
		code   string
	}{
		"ok":          {nil, http.StatusOK, ""},
		"invalid":     {rdap.ErrInvalidDomain, http.StatusBadRequest, "invalid_domain"},
		"unsupported": {rdap.ErrUnsupportedTLD, http.StatusUnprocessableEntity, "unsupported_tld"},
		"not found":   {rdap.ErrNotFound, http.StatusNotFound, "not_found"},
		"upstream":    {rdap.ErrUpstream, http.StatusBadGateway, "registry_unavailable"},
		"unexpected":  {errors.New("boom"), http.StatusInternalServerError, "internal_error"},
	}

	for name, tc := range cases {
		handler := NewHandler(slog.New(slog.NewJSONHandler(io.Discard, nil)), &stubLookuper{}, nil, stubRegistry{err: tc.err}, nil, "")
		rec := do(t, handler, http.MethodPost, "/v1/rdap/domain", `{"domain":"example.com"}`, nil)

		if rec.Code != tc.status || (tc.code != "" && errorCode(t, rec) != tc.code) {
			t.Errorf("%s: got %d %s", name, rec.Code, rec.Body.String())
		}
	}

	handler := NewHandler(slog.New(slog.NewJSONHandler(io.Discard, nil)), &stubLookuper{}, nil, stubRegistry{}, nil, "")

	if rec := do(t, handler, http.MethodPost, "/v1/rdap/domain", `{"domain":"x","extra":1}`, nil); rec.Code != http.StatusBadRequest {
		t.Errorf("unknown fields must be rejected, got %d", rec.Code)
	}
}

func TestReverseDNS(t *testing.T) {
	handler := newTestHandler(&stubLookuper{}, "")

	rec := do(t, handler, http.MethodPost, "/v1/dns/reverse", `{"ip":"1.1.1.1"}`, nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"confirmed":true`) {
		t.Fatalf("unexpected response %d %s", rec.Code, rec.Body.String())
	}

	if rec := do(t, handler, http.MethodPost, "/v1/dns/reverse", `{"ip":"10.0.0.1"}`, nil); rec.Code != http.StatusBadRequest || errorCode(t, rec) != "invalid_ip" {
		t.Errorf("private address: %d %s", rec.Code, rec.Body.String())
	}

	if rec := do(t, handler, http.MethodPost, "/v1/dns/reverse", `{"ip":"1.1.1.1","x":1}`, nil); rec.Code != http.StatusBadRequest {
		t.Errorf("unknown fields must be rejected, got %d", rec.Code)
	}
}

type stubBrazil struct{ err error }

func (s stubBrazil) CEP(_ context.Context, cep string) (brasilapi.CEPResult, error) {
	return brasilapi.CEPResult{CEP: cep, State: "SP", City: "São Paulo"}, s.err
}

func (s stubBrazil) CNPJ(_ context.Context, cnpj string) (brasilapi.CNPJResult, error) {
	return brasilapi.CNPJResult{CNPJ: cnpj, LegalName: "ACME", SecondaryActivities: []brasilapi.Activity{}, Partners: []brasilapi.Partner{}}, s.err
}

func TestBrazilErrorsMapToStableCodes(t *testing.T) {
	cases := map[string]struct {
		path, body string
		err        error
		status     int
		code       string
	}{
		"cep ok":        {"/v1/br/cep", `{"cep":"01001000"}`, nil, http.StatusOK, ""},
		"cep invalid":   {"/v1/br/cep", `{"cep":"1"}`, brasilapi.ErrInvalidCEP, http.StatusBadRequest, "invalid_cep"},
		"cnpj ok":       {"/v1/br/cnpj", `{"cnpj":"00000000000191"}`, nil, http.StatusOK, ""},
		"cnpj invalid":  {"/v1/br/cnpj", `{"cnpj":"1"}`, brasilapi.ErrInvalidCNPJ, http.StatusBadRequest, "invalid_cnpj"},
		"not found":     {"/v1/br/cnpj", `{"cnpj":"00000000000191"}`, brasilapi.ErrNotFound, http.StatusNotFound, "not_found"},
		"upstream":      {"/v1/br/cep", `{"cep":"01001000"}`, brasilapi.ErrUpstream, http.StatusBadGateway, "upstream_unavailable"},
		"unexpected":    {"/v1/br/cep", `{"cep":"01001000"}`, errors.New("boom"), http.StatusInternalServerError, "internal_error"},
		"unknown field": {"/v1/br/cep", `{"cep":"01001000","x":1}`, nil, http.StatusBadRequest, "invalid_request"},
	}

	for name, tc := range cases {
		handler := NewHandler(slog.New(slog.NewJSONHandler(io.Discard, nil)), &stubLookuper{}, nil, nil, stubBrazil{err: tc.err}, "")
		rec := do(t, handler, http.MethodPost, tc.path, tc.body, nil)

		if rec.Code != tc.status || (tc.code != "" && errorCode(t, rec) != tc.code) {
			t.Errorf("%s: got %d %s", name, rec.Code, rec.Body.String())
		}
	}

	if rec := do(t, newTestHandler(&stubLookuper{}, ""), http.MethodPost, "/v1/br/cep", `{"cep":"01001000"}`, nil); rec.Code != http.StatusNotFound && rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("route must be absent without a looker, got %d", rec.Code)
	}
}
