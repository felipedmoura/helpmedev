<?php

namespace App\Services\Content\Connectors;

use App\Data\Netkit\FetchData;
use App\Data\Netkit\FetchResult;
use App\Enums\Content\IngestionErrorCode;
use App\Exceptions\Content\SourceFailedException;
use App\Exceptions\Netkit\FetchFailedException;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Closure;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Everything a connector needs to talk to its source, and everything the engine wants done the same way for every
 * source: a per-host request budget, retries with exponential backoff and jitter for transient failures, conditional
 * requests, and one mapping from what went wrong to a stable error code.
 *
 * Requests go through netkit's allow-listed fetch (ADR 0032). A connector never sees HTTP errors: it gets a successful
 * or 304 result, or a {@see SourceFailedException}.
 */
final class SourceHttp
{
    /** Longest the source's own Retry-After is honored inside a run before giving up on the attempt. */
    private const int MAX_INLINE_WAIT_SECONDS = 5;

    /** Netkit's `source_unavailable` reasons worth another try: the source may recover within seconds. */
    private const array TRANSIENT = ['timeout', 'connect_failed', 'dns_failed', 'request_failed'];

    /** Remaining requests the source reported on its last answer, when it reports them. */
    public ?int $rateLimitRemaining = null;

    /** @var Closure(int): void */
    private readonly Closure $sleep;

    /**
     * @param list<string> $allowedHosts
     * @param (callable(int): void)|null $sleep Receives microseconds. Replaced in tests.
     */
    public function __construct(
        private readonly NetkitClient $netkit,
        private readonly array $allowedHosts,
        ?callable $sleep = null,
    ) {
        $this->sleep = $sleep === null ? static function (int $microseconds): void {
            usleep($microseconds);
        } : $sleep(...);
    }

    /**
     * @param array<string, scalar> $query
     *
     * @throws SourceFailedException
     */
    public function get(
        string $url,
        array $query = [],
        ?string $accept = null,
        ?string $authorization = null,
        ?string $etag = null,
        ?string $lastModified = null,
    ): FetchResult {
        $full = $query === [] ? $url : $url.(str_contains($url, '?') ? '&' : '?').http_build_query($query, '', '&', PHP_QUERY_RFC3986);

        $this->spendBudget((string) parse_url($url, PHP_URL_HOST));

        $maxAttempts = max(1, (int) config('helpmedev.content.fetch_max_attempts'));

        for ($attempt = 1; ; $attempt++) {
            try {
                $result = $this->netkit->fetch(new FetchData($full, $this->allowedHosts, $accept, $authorization, $etag, $lastModified));
            } catch (NetkitUnavailableException $e) {
                throw new SourceFailedException(IngestionErrorCode::NetkitUnavailable, previous: $e);
            } catch (FetchFailedException $e) {
                if ($this->isTransient($e) && $attempt < $maxAttempts) {
                    $this->backoff($attempt);

                    continue;
                }

                throw new SourceFailedException($this->codeFor($e), previous: $e);
            }

            $this->rateLimitRemaining = $result->rateLimitRemaining ?? $this->rateLimitRemaining;

            if ($result->isSuccessful() || $result->isNotModified()) {
                return $result;
            }

            // GitHub answers an exhausted quota with 403, not 429.
            if ($result->isRateLimited() || ($result->status === 403 && $result->rateLimitRemaining === 0)) {
                throw new SourceFailedException(IngestionErrorCode::RateLimited, $result->retryAfter);
            }

            if (in_array($result->status, [401, 403], true)) {
                throw new SourceFailedException(IngestionErrorCode::Unauthorized);
            }

            if ($result->isServerError() && $attempt < $maxAttempts) {
                $this->backoff($attempt, $result->retryAfter);

                continue;
            }

            throw new SourceFailedException(IngestionErrorCode::SourceError, $result->isServerError() ? $result->retryAfter : null);
        }
    }

    /**
     * One shared budget per external host across all sources, so many sources on one host cannot hammer it.
     *
     * @throws SourceFailedException
     */
    private function spendBudget(string $host): void
    {
        $key = 'content.host:'.strtolower($host);
        $limit = max(1, (int) config('helpmedev.content.host_requests_per_minute'));

        if (RateLimiter::tooManyAttempts($key, $limit)) {
            throw new SourceFailedException(IngestionErrorCode::RateLimited, RateLimiter::availableIn($key));
        }

        RateLimiter::hit($key, 60);
    }

    private function isTransient(FetchFailedException $e): bool
    {
        return $e->reason === 'source_unavailable' && in_array($e->detail, self::TRANSIENT, true);
    }

    private function codeFor(FetchFailedException $e): IngestionErrorCode
    {
        return match ($e->reason) {
            'host_not_allowed', 'invalid_request' => IngestionErrorCode::HostNotAllowed,
            'response_too_large' => IngestionErrorCode::ResponseTooLarge,
            'unsupported_content_type' => IngestionErrorCode::UnsupportedContent,
            default => IngestionErrorCode::SourceUnavailable,
        };
    }

    /** 0.5 s, 1 s, 2 s... plus up to 250 ms of jitter, so sources that failed together do not retry together. */
    private function backoff(int $attempt, ?int $retryAfter = null): void
    {
        $seconds = $retryAfter !== null ? min($retryAfter, self::MAX_INLINE_WAIT_SECONDS) : 0.5 * (2 ** ($attempt - 1));

        ($this->sleep)((int) ($seconds * 1_000_000) + random_int(0, 250_000));
    }
}
