# HelpMeDev API

Laravel 13 / PHP 8.5 REST API, served by FrankenPHP. It is the only backend reachable by clients and the
orchestrator for internal services.

- Endpoints and contracts: [../docs/api/openapi.yaml](../docs/api/openapi.yaml)
- Architecture and conventions: [ADR 0007](../docs/adr/0007-backend-conventions.md), [../docs/ai/ARCHITECTURE.md](../docs/ai/ARCHITECTURE.md)

## Run

From the repository root: `docker compose up -d --build`. The API listens on http://localhost:8000.

```bash
docker compose exec api composer test       # Pest
docker compose exec api composer lint       # Pint (check)
docker compose exec api composer analyse    # PHPStan level 8
docker compose exec api php artisan route:list
```

## Processes

| Compose service | Command | Role |
|---|---|---|
| `api` | `frankenphp run` | HTTP |
| `worker` | `php artisan queue:work redis` | Queued jobs |
| `scheduler` | `php artisan schedule:work` | Schedules `ProbeDependenciesJob` every minute |

All three share one image (`Dockerfile`, targets `development` and `production`).
