<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** CNS (Cartao Nacional de Saude, the SUS card): 15 digits; definitive numbers start with 1 or 2, provisional with 7, 8 or 9. */
final class Cns
{
    public static function isValid(string $value): bool
    {
        $cns = Digits::only($value);

        if (strlen($cns) !== 15 || !in_array($cns[0], ['1', '2', '7', '8', '9'], true)) {
            return false;
        }

        return self::sum($cns) % 11 === 0;
    }

    /** @param  bool  $definitive  Derived from a PIS (starts with 1 or 2) when true, provisional (7, 8, 9) when false. */
    public static function generate(bool $definitive = true): string
    {
        if (!$definitive) {
            while (true) {
                $base = (string) Digits::pick([7, 8, 9]).implode('', Digits::random(13));

                for ($last = 0; $last < 10; $last++) {
                    if (self::isValid($base.$last)) {
                        return $base.$last;
                    }
                }
            }
        }

        while (true) {
            $pis = (string) Digits::pick([1, 2]).implode('', Digits::random(10));
            $sum = self::sum($pis);
            $digit = 11 - ($sum % 11);
            $digit = $digit === 11 ? 0 : $digit;

            if ($digit === 10) {
                $adjusted = $sum + 2;
                $digit = 11 - ($adjusted % 11);
                $candidate = $pis.'001'.($digit === 11 ? 0 : $digit);
            } else {
                $candidate = $pis.'000'.$digit;
            }

            if (self::isValid($candidate)) {
                return $candidate;
            }
        }
    }

    /** Digits weighted 15 down to 1 (a 11-digit PIS stops at weight 5). */
    private static function sum(string $digits): int
    {
        $total = 0;

        foreach (str_split($digits) as $index => $digit) {
            $total += (int) $digit * (15 - $index);
        }

        return $total;
    }
}
