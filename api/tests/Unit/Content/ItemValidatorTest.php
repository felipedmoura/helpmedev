<?php

use App\Enums\Content\RejectionReason;
use App\Services\Content\Pipeline\ItemValidator;

it('accepts a titled item with a web address', function () {
    expect(app(ItemValidator::class)->validate(discoveredItem()))->toBeNull();
});

it('rejects an item without a title once markup is removed', function (string $title) {
    expect(app(ItemValidator::class)->validate(discoveredItem(['title' => $title])))->toBe(RejectionReason::MissingTitle);
})->with(['empty' => [''], 'blank' => ['   '], 'only markup' => ['<p></p>'], 'only a script' => ['<script>x()</script>']]);

it('rejects an item whose address is not a public web page', function (string $url) {
    expect(app(ItemValidator::class)->validate(discoveredItem(['url' => $url])))->toBe(RejectionReason::InvalidUrl);
})->with(['javascript' => ['javascript:alert(1)'], 'data' => ['data:text/plain,x'], 'private ip' => ['http://192.168.0.1/a'], 'empty' => ['']]);
