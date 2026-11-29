<?php

namespace App\Services;

use App\Data\Br\CepData;
use App\Data\Br\CepResult;
use App\Data\Br\CnpjData;
use App\Data\Br\CnpjResult;
use App\Enums\CacheKey;
use App\Events\Br\CepLookupPerformed;
use App\Events\Br\CnpjLookupPerformed;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Contracts\Cache\Repository as Cache;
use Illuminate\Support\Facades\Log;
use UnexpectedValueException;

/**
 * Public Brazilian records (CEP, CNPJ) through netkit and BrasilAPI (ADR 0021). Answers are cached so the same
 * number is sent to the third party at most once per TTL; "not found" is cached for at most an hour.
 */
final class BrLookupService
{
    private const int NOT_FOUND_TTL = 3600;

    public function __construct(
        private readonly NetkitClient $netkit,
        private readonly Cache $cache,
    ) {}

    /**
     * @throws NetkitUnavailableException
     */
    public function cep(CepData $data): CepResult
    {
        $result = $this->lookup(
            'br.cep',
            CacheKey::BrCep->key($data->fingerprint()),
            (int) config('helpmedev.br.cep_cache_ttl'),
            fn (): array => $this->netkit->lookupCep($data),
            static fn (array $payload): CepResult => match ($payload['error']['code'] ?? null) {
                'not_found' => CepResult::notFound($data->cep),
                null => CepResult::fromNetkit($payload),
                default => throw new UnexpectedValueException('Unexpected netkit CEP error.'),
            },
        );

        event(new CepLookupPerformed(outcome: $result->outcome, cached: $result->cached));

        return $result;
    }

    /**
     * @throws NetkitUnavailableException
     */
    public function cnpj(CnpjData $data): CnpjResult
    {
        $result = $this->lookup(
            'br.cnpj',
            CacheKey::BrCnpj->key($data->fingerprint()),
            (int) config('helpmedev.br.cnpj_cache_ttl'),
            fn (): array => $this->netkit->lookupCnpj($data),
            static fn (array $payload): CnpjResult => match ($payload['error']['code'] ?? null) {
                'not_found' => CnpjResult::notFound($data->cnpj),
                null => CnpjResult::fromNetkit($payload),
                default => throw new UnexpectedValueException('Unexpected netkit CNPJ error.'),
            },
        );

        event(new CnpjLookupPerformed(outcome: $result->outcome, cached: $result->cached));

        return $result;
    }

    /**
     * Answers are cached only after they pass the contract check, so a broken payload is never replayed.
     *
     * @template T of CepResult|CnpjResult
     *
     * @param callable(): array<array-key, mixed> $fetch
     * @param callable(array<array-key, mixed>): T $build
     * @return T
     *
     * @throws NetkitUnavailableException
     */
    private function lookup(string $operation, string $key, int $ttl, callable $fetch, callable $build): CepResult|CnpjResult
    {
        $cached = $this->cache->get($key);
        $payload = is_array($cached) ? $cached : $fetch();

        try {
            $result = $build($payload);
        } catch (UnexpectedValueException $e) {
            Log::warning('netkit.contract_violation', ['operation' => $operation, 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }

        if (is_array($cached)) {
            /** @var T $copy asCached() returns the same class. */
            $copy = $result->asCached();

            return $copy;
        }

        $this->cache->put($key, $payload, $result->outcome === 'not_found' ? min($ttl, self::NOT_FOUND_TTL) : $ttl);

        return $result;
    }
}
