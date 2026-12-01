<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Dates;

use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;

/**
 * Business-day arithmetic that skips weekends and Brazilian national holidays. Only the calendar day of each
 * argument counts (its own time zone is kept, not converted), so daylight-saving changes never shift a result.
 */
final class BusinessDays
{
    /**
     * Business days between two dates: start excluded, end included. Negative when the range is reversed.
     *
     * @param bool $includeOptionalHolidays Also skip carnival and Corpus Christi.
     */
    public static function between(DateTimeInterface $start, DateTimeInterface $end, bool $includeOptionalHolidays = false): int
    {
        $from = self::day($start);
        $to = self::day($end);
        $sign = $to < $from ? -1 : 1;

        if ($sign === -1) {
            [$from, $to] = [$to, $from];
        }

        $holidays = self::holidays((int) $from->format('Y'), (int) $to->format('Y'), $includeOptionalHolidays);
        $count = 0;

        for ($day = $from->modify('+1 day'); $day <= $to; $day = $day->modify('+1 day')) {
            if (!self::isOff($day, $holidays)) {
                $count++;
            }
        }

        return $count * $sign;
    }

    /** The date `$amount` business days after (or before, when negative) the start, at 00:00 UTC. */
    public static function add(DateTimeInterface $start, int $amount, bool $includeOptionalHolidays = false): DateTimeImmutable
    {
        $day = self::day($start);
        $step = $amount < 0 ? '-1 day' : '+1 day';
        $remaining = abs($amount);
        $years = intdiv($remaining, 200) + 2;
        $holidays = self::holidays((int) $day->format('Y') - $years, (int) $day->format('Y') + $years, $includeOptionalHolidays);

        while ($remaining > 0) {
            $day = $day->modify($step);

            if (!self::isOff($day, $holidays)) {
                $remaining--;
            }
        }

        return $day;
    }

    private static function day(DateTimeInterface $date): DateTimeImmutable
    {
        return (new DateTimeImmutable('today', new DateTimeZone('UTC')))
            ->setDate((int) $date->format('Y'), (int) $date->format('n'), (int) $date->format('j'))
            ->setTime(0, 0);
    }

    /** @return array<string, true> Dates as `Y-m-d`. */
    private static function holidays(int $fromYear, int $toYear, bool $includeOptional): array
    {
        $set = [];

        for ($year = $fromYear; $year <= $toYear; $year++) {
            foreach (BrazilianHolidays::of($year) as $holiday) {
                if (!$holiday->optional || $includeOptional) {
                    $set[$holiday->date->format('Y-m-d')] = true;
                }
            }
        }

        return $set;
    }

    /** @param  array<string, true>  $holidays */
    private static function isOff(DateTimeImmutable $day, array $holidays): bool
    {
        return (int) $day->format('N') >= 6 || isset($holidays[$day->format('Y-m-d')]);
    }
}
