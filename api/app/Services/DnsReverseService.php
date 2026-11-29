<?php

namespace App\Services;

use App\Data\Dns\ReverseData;
use App\Data\Dns\ReverseResult;
use App\Enums\CacheKey;
use App\Events\Dns\DnsReversePerformed;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Contracts\Cache\Repository as Cache;
use Illuminate\Support\Facades\Log;
use UnexpectedValueException;

final class DnsReverseService
{
    public function __construct(
        private readonly NetkitClient $netkit,
        private readonly Cache $cache,
    ) {}

    /**
     * @throws NetkitUnavailableException
     */
    public function reverse(ReverseData $data): ReverseResult
    {
        $key = CacheKey::DnsReverse->key($data->fingerprint());
        $cached = $this->cache->get($key);

        if (is_array($cached)) {
            $result = $this->parse($cached, cached: true);
        } else {
            $payload = $this->netkit->reverseDns($data);
            $result = $this->parse($payload, cached: false);

            $this->cache->put($key, $payload, (int) config('helpmedev.dns.cache_ttl'));
        }

        event(new DnsReversePerformed(
            status: $result->status,
            names: count($result->names),
            cached: $result->cached,
            durationMs: $result->durationMs,
        ));

        return $result;
    }

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws NetkitUnavailableException
     */
    private function parse(array $payload, bool $cached): ReverseResult
    {
        try {
            return ReverseResult::fromNetkit($payload, $cached);
        } catch (UnexpectedValueException $e) {
            Log::warning('netkit.contract_violation', ['operation' => 'dns.reverse', 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }
    }
}
