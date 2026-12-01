<?php

namespace App\Services\Content\Connectors\Support;

use App\Enums\Content\IngestionErrorCode;
use App\Exceptions\Content\SourceFailedException;
use Carbon\CarbonImmutable;
use Throwable;

/**
 * Typed reads from decoded external JSON. Source payloads are untrusted and change shape without notice, so a
 * connector asks for the type it needs and gets null, not an error, when the field is missing or different.
 */
final class Json
{
    /**
     * @param array<array-key, mixed> $data
     */
    public static function string(array $data, string $key): ?string
    {
        $value = $data[$key] ?? null;

        return is_string($value) && trim($value) !== '' ? $value : null;
    }

    /**
     * @param array<array-key, mixed> $data
     */
    public static function int(array $data, string $key): ?int
    {
        $value = $data[$key] ?? null;

        return is_int($value) ? $value : (is_float($value) ? (int) $value : null);
    }

    /**
     * @param array<array-key, mixed> $data
     * @return list<string>
     */
    public static function strings(array $data, string $key): array
    {
        $value = $data[$key] ?? null;

        return is_array($value) ? array_values(array_filter($value, static fn (mixed $item): bool => is_string($item) && $item !== '')) : [];
    }

    /**
     * @param array<array-key, mixed> $data
     * @return array<array-key, mixed>
     */
    public static function map(array $data, string $key): array
    {
        $value = $data[$key] ?? null;

        return is_array($value) ? $value : [];
    }

    /**
     * Each entry of a list that is itself an object; anything else is skipped.
     *
     * @param array<array-key, mixed> $data
     * @return list<array<array-key, mixed>>
     */
    public static function objects(array $data, string $key): array
    {
        return self::onlyObjects($data[$key] ?? null);
    }

    /**
     * @return list<array<array-key, mixed>>
     */
    public static function onlyObjects(mixed $value): array
    {
        return is_array($value) ? array_values(array_filter($value, is_array(...))) : [];
    }

    /**
     * Decodes a payload that must be a JSON object or list; anything else is unusable.
     *
     * @return array<array-key, mixed>|null
     */
    public static function decode(string $body): ?array
    {
        $decoded = json_decode($body, true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * @return array<array-key, mixed>
     *
     * @throws SourceFailedException When the body is not a JSON object or list.
     */
    public static function payload(string $body): array
    {
        return self::decode($body) ?? throw new SourceFailedException(IngestionErrorCode::InvalidPayload);
    }

    public static function date(?string $value): ?CarbonImmutable
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        try {
            return CarbonImmutable::parse($value)->utc();
        } catch (Throwable) {
            return null;
        }
    }

    public static function timestamp(?int $seconds): ?CarbonImmutable
    {
        return $seconds === null || $seconds <= 0 ? null : CarbonImmutable::createFromTimestampUTC($seconds);
    }
}
