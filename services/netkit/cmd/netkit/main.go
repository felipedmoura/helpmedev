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
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"helpmedev/netkit/internal/config"
	"helpmedev/netkit/internal/dns"
	"helpmedev/netkit/internal/httpapi"
	"helpmedev/netkit/internal/telemetry"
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
	server := httpapi.NewServer(cfg.Addr, httpapi.NewHandler(logger, service, webinspect.NewService(webinspect.Config{Timeout: 12 * time.Second}), cfg.Token))

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	errs := make(chan error, 1)
	go func() {
		logger.Info("listening", "addr", cfg.Addr, "env", cfg.Env, "dns_upstream", cfg.DNSUpstream, "tracing", cfg.Telemetry.Enabled)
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
