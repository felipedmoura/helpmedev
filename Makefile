# Developer shortcuts. Everything runs in containers; only Docker is required.
COMPOSE      := docker compose
COMPOSE_PROD := docker compose -f compose.yaml -f compose.prod.yaml
API          := $(COMPOSE) exec api
WEB          := $(COMPOSE) exec web-ui
GO           := docker run --rm -u $(shell id -u):$(shell id -g) -e GOCACHE=/tmp/gocache -e GOPATH=/tmp/gopath -v $(CURDIR)/services/netkit:/src -w /src golang:1.27-alpine

.PHONY: help up down observability logs ps prod-up prod-down secrets \
        deploy rollback deploy-status evals eval search-eval \
        check-links test test-api test-web test-netkit lint lint-api lint-web lint-netkit format e2e check

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

up: ## Start the development stack
	$(COMPOSE) up -d --build

down: ## Stop the development stack
	$(COMPOSE) --profile observability down

observability: ## Start the development stack with tracing and metrics (Jaeger :16686, Grafana :3000)
	OTEL_ENABLED=true $(COMPOSE) --profile observability up -d --build

logs: ## Follow logs of every service
	$(COMPOSE) logs -f

ps: ## Show service status
	$(COMPOSE) ps

prod-up: ## Start the production stack (requires secrets in .env)
	$(COMPOSE_PROD) up -d --build

prod-down: ## Stop the production stack
	$(COMPOSE_PROD) down

deploy: ## Zero-downtime blue-green deploy of the production stack (ADR 0023)
	./scripts/deploy.sh deploy

rollback: ## Switch back to the previous blue-green color
	./scripts/deploy.sh rollback

deploy-status: ## Show the live color and every container
	./scripts/deploy.sh status

secrets: ## Print fresh production secrets
	@./scripts/generate-secrets.sh

test: test-api test-web test-netkit ## Run every unit/integration test suite

test-api: ## Pest (API)
	$(API) composer test

test-web: ## Vitest (web UI)
	$(WEB) npm test

test-netkit: ## go test (netkit)
	$(GO) go test -count=1 ./...

lint: lint-api lint-web lint-netkit ## Static analysis and formatting checks

lint-api: ## Pint + PHPStan
	$(API) composer lint
	$(API) composer analyse

lint-web: ## ESLint + Prettier + tsc
	$(WEB) npm run lint
	$(WEB) npm run format:check
	$(WEB) npm run typecheck

lint-netkit: ## gofmt + go vet
	$(GO) sh -c 'test -z "$$(gofmt -l .)" && go vet ./...'

format: ## Apply formatters
	$(API) composer format
	$(WEB) npm run format
	$(GO) gofmt -w .

e2e: ## Playwright against the running dev stack
	$(COMPOSE) --profile e2e run --rm e2e

core: ## Build and test the @helpmedev/core package and CLI (needs Node 24)
	cd packages/core && npm ci --no-audit --no-fund && npm test

evals: ## Benchmark harness tests (no API calls)
	cd packages/core && npm ci --no-audit --no-fund && npm run build
	cd packages/evals && npm ci --no-audit --no-fund && npm run typecheck && npm test

eval: ## Run the tool-calling benchmark: make eval ARGS="--model claude-sonnet-5-5 --limit 20"
	cd packages/evals && npm run eval -- $(ARGS)

search-eval: ## Tool search benchmark tests (no model download)
	cd packages/core && npm ci --no-audit --no-fund && npm run build
	cd packages/search-eval && npm ci --no-audit --no-fund && npm run typecheck && npm test

check-links: ## Verify every catalog URL still answers (network)
	node scripts/check-links.mjs

check: lint test e2e ## Everything CI runs
