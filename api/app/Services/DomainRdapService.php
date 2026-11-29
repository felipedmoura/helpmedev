<?php

namespace App\Services;

use App\Data\Domain\RdapData;
use App\Data\Domain\RdapResult;
use App\Enums\CacheKey;
use App\Events\Domain\DomainRdapPerformed;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Contracts\Cache\Repository as Cache;
use Illuminate\Support\Facades\Log;
use UnexpectedValueException;

final class DomainRdapService
{
    public function __construct(
        private readonly NetkitClient $netkit,
        private readonly Cache $cache,
    ) {}

    /**
     * Looks up the registration of a domain, caching answers (including "not registered") for a few minutes.
     *
     * @throws NetkitUnavailableException
     */
    public function lookup(RdapData $data): RdapResult
    {
        $key = CacheKey::DomainRdap->key($data->fingerprint());
        $cached = $this->cache->get($key);

        if (is_array($cached)) {
            $result = $this->parse($data, $cached)->asCached();
        } else {
            $payload = $this->netkit->lookupRdap($data);
            $result = $this->parse($data, $payload);

            $this->cache->put($key, $payload, (int) config('helpmedev.rdap.cache_ttl'));
        }

        event(new DomainRdapPerformed(outcome: $result->outcome, cached: $result->cached));

        return $result;
    }

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws NetkitUnavailableException
     */
    private function parse(RdapData $data, array $payload): RdapResult
    {
        try {
            return match ($payload['error']['code'] ?? null) {
                'not_found' => RdapResult::withoutRecord(RdapResult::NOT_REGISTERED, $data->hostname),
                'unsupported_tld' => RdapResult::withoutRecord(RdapResult::UNSUPPORTED_TLD, $data->hostname),
                null => RdapResult::fromNetkit($payload),
                default => throw new UnexpectedValueException('Unexpected netkit RDAP error.'),
            };
        } catch (UnexpectedValueException $e) {
            Log::warning('netkit.contract_violation', ['operation' => 'domain.rdap', 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }
    }
}
