// Package config loads netkit settings from environment variables.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"net"
	"os"
	"strconv"
	"time"
)

// Config is the validated runtime configuration.
type Config struct {
	Addr          string
	Env           string
	Token         string
	DNSUpstream   string
	LookupTimeout time.Duration
	MaxInFlight   int
	LogLevel      slog.Level
}

// Production reports whether the service runs with production safeguards.
func (c Config) Production() bool {
	return c.Env == "production"
}

// Load reads the configuration using getenv (os.Getenv in production code).
func Load(getenv func(string) string) (Config, error) {
	cfg := Config{
		Addr:        withDefault(getenv("NETKIT_ADDR"), ":8080"),
		Env:         withDefault(getenv("NETKIT_ENV"), "development"),
		Token:       getenv("NETKIT_TOKEN"),
		DNSUpstream: withDefault(getenv("NETKIT_DNS_UPSTREAM"), "1.1.1.1:53"),
	}

	var err error

	if cfg.LookupTimeout, err = time.ParseDuration(withDefault(getenv("NETKIT_LOOKUP_TIMEOUT"), "3s")); err != nil {
		return Config{}, fmt.Errorf("NETKIT_LOOKUP_TIMEOUT: %w", err)
	}
	if cfg.MaxInFlight, err = strconv.Atoi(withDefault(getenv("NETKIT_MAX_IN_FLIGHT"), "64")); err != nil {
		return Config{}, fmt.Errorf("NETKIT_MAX_IN_FLIGHT: %w", err)
	}
	if err = cfg.LogLevel.UnmarshalText([]byte(withDefault(getenv("NETKIT_LOG_LEVEL"), "info"))); err != nil {
		return Config{}, fmt.Errorf("NETKIT_LOG_LEVEL: %w", err)
	}

	if err = cfg.validate(); err != nil {
		return Config{}, err
	}

	return cfg, nil
}

// FromEnv loads the configuration from the process environment.
func FromEnv() (Config, error) {
	return Load(os.Getenv)
}

func (c Config) validate() error {
	if c.Env != "development" && c.Env != "production" {
		return fmt.Errorf("NETKIT_ENV must be development or production, got %q", c.Env)
	}
	if c.Production() && len(c.Token) < 32 {
		return errors.New("NETKIT_TOKEN must be set (at least 32 characters) in production")
	}
	if _, _, err := net.SplitHostPort(c.DNSUpstream); err != nil {
		return fmt.Errorf("NETKIT_DNS_UPSTREAM must be host:port: %w", err)
	}
	if c.LookupTimeout <= 0 || c.LookupTimeout > 10*time.Second {
		return errors.New("NETKIT_LOOKUP_TIMEOUT must be within (0, 10s]")
	}
	if c.MaxInFlight < 1 {
		return errors.New("NETKIT_MAX_IN_FLIGHT must be at least 1")
	}

	return nil
}

func withDefault(value, fallback string) string {
	if value == "" {
		return fallback
	}

	return value
}
