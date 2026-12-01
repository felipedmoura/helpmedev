<?php

use App\Services\Content\Pipeline\TitleTokens;

it('compares titles without case, accents, punctuation or filler words', function () {
    expect(TitleTokens::of('Show HN: Café-Rust, the Parser (v2.0)!'))->toBe(['cafe', 'rust', 'parser', 'v2.0'])
        ->and(TitleTokens::fingerprint('The Rust Parser'))->toBe(TitleTokens::fingerprint('rust parser!'))
        ->and(TitleTokens::fingerprint('Rust parser'))->not->toBe(TitleTokens::fingerprint('Go parser'));
});

it('keeps tokens such as c++ and c# distinct', function () {
    expect(TitleTokens::of('C++ and C# compared'))->toBe(['c++', 'c#', 'compared']);
});

it('measures how much two titles share', function () {
    $a = TitleTokens::of('Postgres 18 adds asynchronous I/O to the storage layer');
    $b = TitleTokens::of('Postgres 18 adds asynchronous I/O in the storage layer');
    $c = TitleTokens::of('A completely different story about databases');

    expect(TitleTokens::similarity($a, $a))->toBe(1.0)
        ->and(TitleTokens::similarity($a, $b))->toBeGreaterThan(0.85)
        ->and(TitleTokens::similarity($a, $c))->toBeLessThan(0.2)
        ->and(TitleTokens::similarity([], []))->toBe(0.0);
});
