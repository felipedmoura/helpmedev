package httpapi

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"

	"helpmedev/netkit/internal/fetch"
)

type stubFetcher struct {
	err     error
	request fetch.Request
}

func (s *stubFetcher) Fetch(_ context.Context, req fetch.Request) (fetch.Result, error) {
	s.request = req

	return fetch.Result{Status: 200, Body: "{}", ContentType: "application/json"}, s.err
}

func fetchHandler(stub *stubFetcher, token string) http.Handler {
	return NewHandler(slog.New(slog.NewJSONHandler(io.Discard, nil)), &stubLookuper{}, nil, nil, nil, token, WithFetcher(stub))
}

func TestFetchRouteIsAbsentWithoutFetcher(t *testing.T) {
	rec := do(t, newTestHandler(&stubLookuper{}, ""), http.MethodPost, "/v1/fetch", `{"url":"https://example.com","allowed_hosts":["example.com"]}`, nil)

	if rec.Code != http.StatusNotFound && rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("route must not exist when fetching is disabled, got %d", rec.Code)
	}
}

func TestFetchPassesRequestToService(t *testing.T) {
	stub := &stubFetcher{}
	body := `{"url":"https://example.com/feed","allowed_hosts":["example.com"],"accept":"application/json","headers":{"authorization":"Bearer x","if_none_match":"\"e\""}}`
	rec := do(t, fetchHandler(stub, ""), http.MethodPost, "/v1/fetch", body, nil)

	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"status":200`) {
		t.Fatalf("unexpected response: %d %s", rec.Code, rec.Body.String())
	}
	if stub.request.URL != "https://example.com/feed" || stub.request.Headers.Authorization != "Bearer x" || stub.request.Headers.IfNoneMatch != `"e"` || stub.request.AllowedHosts[0] != "example.com" {
		t.Fatalf("request not forwarded: %+v", stub.request)
	}
}

func TestFetchErrorsMapToStableCodes(t *testing.T) {
	cases := map[string]struct {
		err    error
		status int
		code   string
	}{
		"invalid":     {fetch.ErrInvalidRequest, http.StatusBadRequest, "invalid_request"},
		"not allowed": {fetch.ErrHostNotAllowed, http.StatusBadRequest, "host_not_allowed"},
		"too large":   {fetch.ErrTooLarge, http.StatusBadGateway, "response_too_large"},
		"content":     {fetch.ErrUnsupportedContent, http.StatusBadGateway, "unsupported_content_type"},
		"upstream":    {&fetch.UpstreamError{Code: "timeout"}, http.StatusBadGateway, "source_unavailable"},
		"unexpected":  {errors.New("boom"), http.StatusInternalServerError, "internal_error"},
	}

	for name, tc := range cases {
		rec := do(t, fetchHandler(&stubFetcher{err: tc.err}, ""), http.MethodPost, "/v1/fetch", `{"url":"https://example.com","allowed_hosts":["example.com"]}`, nil)

		if rec.Code != tc.status || errorCode(t, rec) != tc.code {
			t.Errorf("%s: got %d %s", name, rec.Code, rec.Body.String())
		}
	}
}

func TestFetchRejectsUnknownFieldsAndMissingToken(t *testing.T) {
	handler := fetchHandler(&stubFetcher{}, "secret")

	if rec := do(t, handler, http.MethodPost, "/v1/fetch", `{"url":"https://example.com","allowed_hosts":["example.com"]}`, nil); rec.Code != http.StatusUnauthorized {
		t.Errorf("a missing token must be refused, got %d", rec.Code)
	}

	headers := map[string]string{"X-Internal-Token": "secret"}
	if rec := do(t, handler, http.MethodPost, "/v1/fetch", `{"url":"https://example.com","allowed_hosts":["example.com"],"method":"POST"}`, headers); rec.Code != http.StatusBadRequest {
		t.Errorf("unknown fields must be refused, got %d", rec.Code)
	}
}
