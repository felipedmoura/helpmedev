package httpapi

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"

	"helpmedev/netkit/internal/sitefiles"
	"helpmedev/netkit/internal/tlscheck"
)

type stubTLS struct {
	err  error
	host string
	port int
}

func (s *stubTLS) Check(_ context.Context, host string, port int) (tlscheck.Result, error) {
	s.host, s.port = host, port

	return tlscheck.Result{Host: host, Port: port, Chain: []tlscheck.Certificate{}, Protocols: []tlscheck.Protocol{}}, s.err
}

type stubSite struct {
	err error
	url string
}

func (s *stubSite) Read(_ context.Context, rawURL string) (sitefiles.Result, error) {
	s.url = rawURL

	return sitefiles.Result{Origin: "https://example.com", Files: []sitefiles.File{{Name: "robots", Path: "/robots.txt", Status: 200}}}, s.err
}

func networkHandler(tls *stubTLS, site *stubSite, token string) http.Handler {
	return NewHandler(slog.New(slog.NewJSONHandler(io.Discard, nil)), &stubLookuper{}, nil, nil, nil, token, WithTLSChecker(tls), WithSiteReader(site))
}

func TestNetworkRoutesAreAbsentWhenNotEnabled(t *testing.T) {
	for _, path := range []string{"/v1/tls/check", "/v1/web/files"} {
		rec := do(t, newTestHandler(&stubLookuper{}, ""), http.MethodPost, path, `{}`, nil)

		if rec.Code != http.StatusNotFound && rec.Code != http.StatusMethodNotAllowed {
			t.Errorf("%s must not exist when disabled, got %d", path, rec.Code)
		}
	}
}

func TestTLSCheckPassesTargetAndMapsErrors(t *testing.T) {
	stub := &stubTLS{}
	rec := do(t, networkHandler(stub, &stubSite{}, ""), http.MethodPost, "/v1/tls/check", `{"host":"example.com","port":8443}`, nil)

	if rec.Code != http.StatusOK || stub.host != "example.com" || stub.port != 8443 {
		t.Fatalf("unexpected response: %d %s (%s:%d)", rec.Code, rec.Body.String(), stub.host, stub.port)
	}

	for name, tc := range map[string]struct {
		err    error
		status int
		code   string
	}{
		"invalid":    {tlscheck.ErrInvalidTarget, http.StatusBadRequest, "invalid_target"},
		"unexpected": {errors.New("boom"), http.StatusInternalServerError, "internal_error"},
	} {
		rec := do(t, networkHandler(&stubTLS{err: tc.err}, &stubSite{}, ""), http.MethodPost, "/v1/tls/check", `{"host":"example.com"}`, nil)

		if rec.Code != tc.status || errorCode(t, rec) != tc.code {
			t.Errorf("%s: got %d %s", name, rec.Code, rec.Body.String())
		}
	}
}

func TestSiteFilesPassesURLAndMapsErrors(t *testing.T) {
	stub := &stubSite{}
	rec := do(t, networkHandler(&stubTLS{}, stub, ""), http.MethodPost, "/v1/web/files", `{"url":"example.com/path"}`, nil)

	if rec.Code != http.StatusOK || stub.url != "example.com/path" || !strings.Contains(rec.Body.String(), `"robots"`) {
		t.Fatalf("unexpected response: %d %s", rec.Code, rec.Body.String())
	}

	for name, tc := range map[string]struct {
		err    error
		status int
		code   string
	}{
		"invalid":    {sitefiles.ErrInvalidURL, http.StatusBadRequest, "invalid_url"},
		"unexpected": {errors.New("boom"), http.StatusInternalServerError, "internal_error"},
	} {
		rec := do(t, networkHandler(&stubTLS{}, &stubSite{err: tc.err}, ""), http.MethodPost, "/v1/web/files", `{"url":"example.com"}`, nil)

		if rec.Code != tc.status || errorCode(t, rec) != tc.code {
			t.Errorf("%s: got %d %s", name, rec.Code, rec.Body.String())
		}
	}
}

func TestNetworkRoutesRequireTheTokenAndRejectUnknownFields(t *testing.T) {
	handler := networkHandler(&stubTLS{}, &stubSite{}, "secret")
	headers := map[string]string{"X-Internal-Token": "secret"}

	for path, body := range map[string]string{
		"/v1/tls/check": `{"host":"example.com"}`,
		"/v1/web/files": `{"url":"example.com"}`,
	} {
		if rec := do(t, handler, http.MethodPost, path, body, nil); rec.Code != http.StatusUnauthorized {
			t.Errorf("%s: a missing token must be refused, got %d", path, rec.Code)
		}

		extra := strings.TrimSuffix(body, "}") + `,"path":"/etc/passwd"}`
		if rec := do(t, handler, http.MethodPost, path, extra, headers); rec.Code != http.StatusBadRequest {
			t.Errorf("%s: unknown fields must be refused, got %d", path, rec.Code)
		}
	}
}
