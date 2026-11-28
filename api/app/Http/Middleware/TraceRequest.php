<?php

namespace App\Http\Middleware;

use App\Telemetry\Tracing;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use OpenTelemetry\API\Trace\SpanKind;
use OpenTelemetry\API\Trace\StatusCode;
use OpenTelemetry\SemConv\Attributes\HttpAttributes;
use OpenTelemetry\SemConv\Attributes\UrlAttributes;
use Symfony\Component\HttpFoundation\Response;

/**
 * Server span per request. Continues an incoming W3C trace when present and
 * links traces to logs: the span carries the request id and the trace id is
 * added to the log Context.
 *
 * Deliberately recorded: method, route template, status, scheme. Never: query
 * string, body, headers, client IP or user agent.
 */
final class TraceRequest
{
    public function __construct(
        private readonly Tracing $tracing,
    ) {}

    /**
     * @param Closure(Request): Response $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('up')) {
            return $next($request);
        }

        $parent = $this->tracing->extract(array_filter([
            'traceparent' => $request->headers->get('traceparent'),
            'tracestate' => $request->headers->get('tracestate'),
        ]));

        $span = $this->tracing->tracer()
            ->spanBuilder($request->method() ?: 'HTTP')
            ->setParent($parent)
            ->setSpanKind(SpanKind::KIND_SERVER)
            ->setAttribute(HttpAttributes::HTTP_REQUEST_METHOD, $request->method())
            ->setAttribute(UrlAttributes::URL_SCHEME, $request->getScheme())
            ->setAttribute(Tracing::ATTRIBUTE_REQUEST_ID, (string) Context::get('request_id', ''))
            ->startSpan();
        $scope = $span->activate();

        if ($span->getContext()->isSampled()) {
            Context::add('trace_id', $span->getContext()->getTraceId());
        }

        try {
            $response = $next($request);
        } finally {
            $scope->detach();
        }

        $route = $request->route()?->uri();

        if ($route !== null) {
            $span->updateName("{$request->method()} /{$route}");
            $span->setAttribute(HttpAttributes::HTTP_ROUTE, "/{$route}");
        }

        $status = $response->getStatusCode();
        $span->setAttribute(HttpAttributes::HTTP_RESPONSE_STATUS_CODE, $status);

        if ($status >= 500) {
            $span->setStatus(StatusCode::STATUS_ERROR);
        }

        $span->end();

        return $response;
    }
}
