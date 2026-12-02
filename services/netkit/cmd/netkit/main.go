// Command netkit serves network tooling (DNS lookups) for the HelpMeDev API.
//
// Usage:
//
//	netkit              start the HTTP server
//	netkit healthcheck  probe the local server (used by the container HEALTHCHECK)
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"helpmedev/netkit/internal/brasilapi"
	"helpmedev/netkit/internal/config"
	"helpmedev/netkit/internal/dns"
	"helpmedev/netkit/internal/fetch"
	"helpmedev/netkit/internal/httpapi"
	"helpmedev/netkit/internal/rdap"
	"helpmedev/netkit/internal/sitefiles"
	"helpmedev/netkit/internal/telemetry"
	"helpmedev/netkit/internal/tlscheck"
	"helpmedev/netkit/internal/webinspect"
)

func main() {
	if len(os.Args) > 1 && os.Args[1] == "healthcheck" {
		os.Exit(healthcheck())
	}

	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "netkit:", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.FromEnv()
	if err != nil {
		return err
	}

	logger := slog.New(slog.NewJSONHandler(os.Stderr, &slog.HandlerOptions{Level: cfg.LogLevel})).With("service", "netkit")

	shutdownTelemetry, err := telemetry.Setup(context.Background(), cfg.Telemetry, cfg.Env)
	if err != nil {
		return err
	}
	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := shutdownTelemetry(ctx); err != nil {
			logger.Warn("telemetry shutdown failed", "error", err)
		}
	}()

	if cfg.Token == "" {
		logger.Warn("NETKIT_TOKEN is empty: the lookup endpoint relies on network isolation only")
	}

	resolver := dns.NewUpstreamResolver(cfg.DNSUpstream, cfg.LookupTimeout)
	service := dns.NewService(resolver, cfg.DNSUpstream, cfg.LookupTimeout, cfg.MaxInFlight)
	options := []httpapi.Option{
		httpapi.WithTLSChecker(tlscheck.NewService(tlscheck.Config{Timeout: 12 * time.Second})),
		httpapi.WithSiteReader(sitefiles.NewService(sitefiles.Config{Timeout: 12 * time.Second})),
	}
	if cfg.FetchEnabled {
		options = append(options, httpapi.WithFetcher(fetch.NewService(fetch.Config{MaxBytes: cfg.FetchMaxBytes})))
	}

	server := httpapi.NewServer(cfg.Addr, httpapi.NewHandler(logger, service, webinspect.NewService(webinspect.Config{Timeout: 12 * time.Second}), rdap.NewService(rdap.Config{Client: safeHTTPClient()}), brasilapi.NewService(brasilapi.Config{Client: safeHTTPClient()}), cfg.Token, options...))

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	errs := make(chan error, 1)
	go func() {
		logger.Info("listening", "addr", cfg.Addr, "env", cfg.Env, "dns_upstream", cfg.DNSUpstream, "tracing", cfg.Telemetry.Enabled, "fetch", cfg.FetchEnabled)
		errs <- server.ListenAndServe()
	}()

	select {
	case err := <-errs:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
		logger.Info("shutting down")
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	return server.Shutdown(shutdownCtx)
}

func healthcheck() int {
	addr := os.Getenv("NETKIT_ADDR")
	if addr == "" {
		addr = ":8080"
	}

	client := http.Client{Timeout: 2 * time.Second}
	resp, err := client.Get("http://127.0.0.1" + portOf(addr) + "/healthz")
	if err != nil {
		return 1
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return 1
	}

	return 0
}

// portOf returns ":port" from "host:port" or ":port".
func portOf(addr string) string {
	for i := len(addr) - 1; i >= 0; i-- {
		if addr[i] == ':' {
			return addr[i:]
		}
	}

	return ":" + addr
}

// safeHTTPClient is the client for third-party registries and BrasilAPI: public addresses only (ADR 0017), HTTPS only, few redirects.
func safeHTTPClient() *http.Client {
	return &http.Client{
		Timeout: 8 * time.Second,
		Transport: &http.Transport{
			DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
				return webinspect.DialPublic(ctx, net.DefaultResolver, webinspect.IsPublic, network, address)
			},
			TLSHandshakeTimeout:    5 * time.Second,
			ResponseHeaderTimeout:  6 * time.Second,
			MaxResponseHeaderBytes: 32 << 10,
			DisableKeepAlives:      true,
		},
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if req.URL.Scheme != "https" || len(via) >= 3 {
				return http.ErrUseLastResponse
			}

			return nil
		},
	}
}
