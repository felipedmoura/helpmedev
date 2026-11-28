<?php

namespace App\Services;

use App\Data\Dns\LookupData;
use App\Data\Dns\LookupResult;
use App\Enums\CacheKey;
use App\Events\Dns\DnsLookupPerformed;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Contracts\Cache\Repository as Cache;
use Illuminate\Support\Facades\Log;
use UnexpectedValueException;

final class DnsLookupService
{
    public function __construct(
        private readonly NetkitClient $netkit,
        private readonly Cache $cache,
    ) {}

    /**
     * Resolves the requested record types, serving identical lookups from cache.
     *
     * @throws NetkitUnavailableException
     */
    public function lookup(LookupData $data): LookupResult
    {
        $key = CacheKey::DnsLookup->key($data->fingerprint());
        $cached = $this->cache->get($key);

        if (is_array($cached)) {
            $result = $this->parse($cached, cached: true);
        } else {
            $payload = $this->netkit->lookupDns($data);
            $result = $this->parse($payload, cached: false);

            $this->cache->put($key, $payload, (int) config('helpmedev.dns.cache_ttl'));
        }

        event(new DnsLookupPerformed(
            types: $data->types,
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
    private function parse(array $payload, bool $cached): LookupResult
    {
        try {
            return LookupResult::fromNetkit($payload, $cached);
        } catch (UnexpectedValueException $e) {
            Log::warning('netkit.contract_violation', ['operation' => 'dns.lookup', 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }
    }
}
