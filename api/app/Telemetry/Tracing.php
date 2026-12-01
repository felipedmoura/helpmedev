<?php

namespace App\Telemetry;

use OpenTelemetry\API\Trace\Propagation\TraceContextPropagator;
use OpenTelemetry\API\Trace\SpanInterface;
use OpenTelemetry\API\Trace\SpanKind;
use OpenTelemetry\API\Trace\StatusCode;
use OpenTelemetry\API\Trace\TracerInterface;
use OpenTelemetry\Context\ContextInterface;
use OpenTelemetry\SemConv\Attributes\ErrorAttributes;
use Throwable;

/**
 * Thin, typed facade over the OpenTelemetry API used across the app. When
 * tracing is disabled the injected tracer is a no-op, so callers never branch.
 */
final readonly class Tracing
{
    public const string ATTRIBUTE_REQUEST_ID = 'helpmedev.request_id';

    // OpenTelemetry GenAI semantic conventions for tool execution, so agent tooling dashboards read them as is.
    public const string ATTRIBUTE_GEN_AI_OPERATION = 'gen_ai.operation.name';

    public const string ATTRIBUTE_GEN_AI_TOOL = 'gen_ai.tool.name';

    public const string ATTRIBUTE_MCP_OUTCOME = 'helpmedev.mcp.outcome';

    public function __construct(
        private TracerInterface $tracer,
    ) {}

    /**
     * Runs `$callback` inside a new span (child of the active one) and ends it,
     * recording exceptions as errors.
     *
     * @template T
     *
     * @param non-empty-string $name
     * @param SpanKind::KIND_* $kind
     * @param array<string, scalar|list<scalar>> $attributes
     * @param callable(SpanInterface): T $callback
     * @return T
     *
     * @throws Throwable Re-thrown after being recorded.
     */
    public function inSpan(string $name, callable $callback, int $kind = SpanKind::KIND_INTERNAL, array $attributes = []): mixed
    {
        $span = $this->tracer->spanBuilder($name)->setSpanKind($kind)->setAttributes($attributes)->startSpan();
        $scope = $span->activate();

        try {
            return $callback($span);
        } catch (Throwable $e) {
            $span->recordException($e);
            $span->setStatus(StatusCode::STATUS_ERROR);
            $span->setAttribute(ErrorAttributes::ERROR_TYPE, $e::class);

            throw $e;
        } finally {
            $scope->detach();
            $span->end();
        }
    }

    /**
     * W3C trace context headers (`traceparent`, `tracestate`) for the active span.
     *
     * @return array<string, string>
     */
    public function propagationHeaders(): array
    {
        $headers = [];
        TraceContextPropagator::getInstance()->inject($headers);

        return $headers;
    }

    /**
     * Context extracted from incoming W3C trace headers (a new root when absent).
     *
     * @param array<string, string> $headers Lowercase header names.
     */
    public function extract(array $headers): ContextInterface
    {
        return TraceContextPropagator::getInstance()->extract($headers);
    }

    public function tracer(): TracerInterface
    {
        return $this->tracer;
    }
}
