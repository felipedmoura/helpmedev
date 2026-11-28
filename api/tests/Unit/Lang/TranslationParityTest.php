<?php

use App\Enums\ErrorCode;
use App\Enums\Locale;
use Illuminate\Support\Arr;

/**
 * @return list<string>
 */
function translationKeys(string $locale, string $file): array
{
    $path = lang_path("{$locale}/{$file}.php");

    expect($path)->toBeFile();

    $keys = array_keys(Arr::dot(require $path));
    sort($keys);

    return $keys;
}

it('defines every translation key in every locale', function (string $file) {
    $reference = translationKeys(Locale::fallback()->value, $file);

    foreach (Locale::values() as $locale) {
        expect(translationKeys($locale, $file))->toBe($reference, "Locale [{$locale}] is out of sync for [{$file}].");
    }
})->with(fn () => array_map(
    static fn (string $path): string => basename($path, '.php'),
    glob(dirname(__DIR__, 3).'/lang/en/*.php') ?: [],
));

it('has a message for every error code', function () {
    foreach (ErrorCode::cases() as $code) {
        expect(__("errors.{$code->value}"))->not->toBe("errors.{$code->value}");
    }
});
