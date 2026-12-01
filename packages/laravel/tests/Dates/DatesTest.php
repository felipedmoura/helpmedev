<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Dates\BrazilianHolidays;
use HelpMeDev\Laravel\Dates\BusinessDays;
use HelpMeDev\Laravel\Dates\HolidayId;

// Expected values are the ones the web UI's holidays.test.ts asserts.

it('computes Easter', function (int $year, string $iso) {
    expect(BrazilianHolidays::easter($year)->format('Y-m-d'))->toBe($iso);
})->with([[2024, '2024-03-31'], [2025, '2025-04-20'], [2026, '2026-04-05']]);

it('lists national holidays with the movable ones derived from Easter', function () {
    $byId = [];

    foreach (BrazilianHolidays::of(2026) as $holiday) {
        $byId[$holiday->id->value] = $holiday;
    }

    expect($byId['goodFriday']->date->format('Y-m-d'))->toBe('2026-04-03')
        ->and($byId['carnivalMonday']->date->format('Y-m-d'))->toBe('2026-02-16')
        ->and($byId['corpusChristi']->date->format('Y-m-d'))->toBe('2026-06-04')
        ->and($byId['carnivalMonday']->optional)->toBeTrue()
        ->and($byId['blackConsciousness']->date->format('Y-m-d'))->toBe('2026-11-20');

    $has2023 = array_filter(BrazilianHolidays::of(2023), fn ($holiday) => $holiday->id === HolidayId::BlackConsciousness);

    expect($has2023)->toBeEmpty();
});

it('sorts holidays by date', function () {
    $dates = array_map(fn ($holiday) => $holiday->date->format('Y-m-d'), BrazilianHolidays::of(2026));
    $sorted = $dates;
    sort($sorted);

    expect($dates)->toBe($sorted);
});

it('counts business days skipping weekends and holidays', function () {
    $day = fn (string $iso) => new DateTimeImmutable($iso);

    expect(BusinessDays::between($day('2026-04-27'), $day('2026-05-01')))->toBe(3)
        ->and(BusinessDays::between($day('2026-05-01'), $day('2026-04-27')))->toBe(-3)
        ->and(BusinessDays::between($day('2026-02-13'), $day('2026-02-18')))->toBe(3)
        ->and(BusinessDays::between($day('2026-02-13'), $day('2026-02-18'), true))->toBe(1);
});

it('adds business days in both directions', function () {
    $day = fn (string $iso) => new DateTimeImmutable($iso);

    expect(BusinessDays::add($day('2026-04-30'), 1)->format('Y-m-d'))->toBe('2026-05-04')
        ->and(BusinessDays::add($day('2026-05-04'), -1)->format('Y-m-d'))->toBe('2026-04-30')
        ->and(BusinessDays::add($day('2026-12-24'), 2)->format('Y-m-d'))->toBe('2026-12-29')
        ->and(BusinessDays::add($day('2026-12-24'), 0)->format('Y-m-d'))->toBe('2026-12-24');
});

it('only looks at the calendar day, whatever the time zone', function () {
    $late = new DateTimeImmutable('2026-04-30 23:30', new DateTimeZone('America/Sao_Paulo'));

    expect(BusinessDays::add($late, 1)->format('Y-m-d'))->toBe('2026-05-04');
});

it('round-trips add and between over long ranges', function () {
    $start = new DateTimeImmutable('2026-01-02');
    $end = BusinessDays::add($start, 500);

    expect(BusinessDays::between($start, $end))->toBe(500)
        ->and(BusinessDays::between($end, $start))->toBe(-500);
});
