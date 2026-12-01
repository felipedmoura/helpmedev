<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Dates;

use DateTimeImmutable;
use DateTimeZone;

/** Brazilian national holidays, including the ones that move with Easter. */
final class BrazilianHolidays
{
    /** Easter Sunday of a year (Meeus/Jones/Butcher algorithm), at 00:00 UTC. */
    public static function easter(int $year): DateTimeImmutable
    {
        $a = $year % 19;
        $b = intdiv($year, 100);
        $c = $year % 100;
        $d = intdiv($b, 4);
        $e = $b % 4;
        $f = intdiv($b + 8, 25);
        $g = intdiv($b - $f + 1, 3);
        $h = (19 * $a + $b - $d - $g + 15) % 30;
        $i = intdiv($c, 4);
        $k = $c % 4;
        $l = (32 + 2 * $e + 2 * $i - $h - $k) % 7;
        $m = intdiv($a + 11 * $h + 22 * $l, 451);
        $month = intdiv($h + $l - 7 * $m + 114, 31);
        $day = (($h + $l - 7 * $m + 114) % 31) + 1;

        return self::utc($year, $month, $day);
    }

    /**
     * National holidays of a year, sorted by date. Black Consciousness Day is national since 2024 (Law 14.759/2023).
     *
     * @return list<Holiday>
     */
    public static function of(int $year): array
    {
        $easter = self::easter($year);
        $fixed = fn (HolidayId $id, int $month, int $day, bool $optional = false): Holiday => new Holiday($id, self::utc($year, $month, $day), $optional);
        $moving = fn (HolidayId $id, int $offset, bool $optional = false): Holiday => new Holiday($id, $easter->modify(sprintf('%+d days', $offset)), $optional);

        $holidays = [
            $fixed(HolidayId::NewYear, 1, 1),
            $moving(HolidayId::CarnivalMonday, -48, true),
            $moving(HolidayId::CarnivalTuesday, -47, true),
            $moving(HolidayId::GoodFriday, -2),
            $moving(HolidayId::Easter, 0),
            $fixed(HolidayId::Tiradentes, 4, 21),
            $fixed(HolidayId::LabourDay, 5, 1),
            $moving(HolidayId::CorpusChristi, 60, true),
            $fixed(HolidayId::Independence, 9, 7),
            $fixed(HolidayId::OurLady, 10, 12),
            $fixed(HolidayId::AllSouls, 11, 2),
            $fixed(HolidayId::Republic, 11, 15),
            ...($year >= 2024 ? [$fixed(HolidayId::BlackConsciousness, 11, 20)] : []),
            $fixed(HolidayId::Christmas, 12, 25),
        ];

        usort($holidays, fn (Holiday $left, Holiday $right): int => $left->date <=> $right->date);

        return $holidays;
    }

    private static function utc(int $year, int $month, int $day): DateTimeImmutable
    {
        return (new DateTimeImmutable('today', new DateTimeZone('UTC')))->setDate($year, $month, $day)->setTime(0, 0);
    }
}
