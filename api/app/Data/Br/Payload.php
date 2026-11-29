<?php

namespace App\Data\Br;

/**
 * Typed reads from a netkit payload: empty strings and wrong types become null.
 */
final class Payload
{
    /**
     * @param array<array-key, mixed> $payload
     */
    public static function text(array $payload, string $key): ?string
    {
        $value = $payload[$key] ?? null;

        return is_string($value) && trim($value) !== '' ? $value : null;
    }

    /**
     * @param array<array-key, mixed> $payload
     */
    public static function bool(array $payload, string $key): ?bool
    {
        return is_bool($payload[$key] ?? null) ? $payload[$key] : null;
    }

    /**
     * @param array<array-key, mixed> $payload
     * @return list<array<array-key, mixed>>
     */
    public static function objects(array $payload, string $key): array
    {
        $value = $payload[$key] ?? null;

        return is_array($value) ? array_values(array_filter($value, is_array(...))) : [];
    }
}
