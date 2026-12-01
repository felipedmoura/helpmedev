<?php

use App\Services\Content\Pipeline\UrlCanonicalizer;

it('gives one canonical address to the same page', function (string $variant) {
    $urls = new UrlCanonicalizer;

    expect($urls->canonicalize($variant))->toBe('https://example.com/blog/post?a=1&b=2');
})->with([
    'plain' => 'https://example.com/blog/post?a=1&b=2',
    'upper-case host and scheme' => 'HTTPS://Example.COM/blog/post?a=1&b=2',
    'trailing slash' => 'https://example.com/blog/post/?a=1&b=2',
    'fragment' => 'https://example.com/blog/post?a=1&b=2#comments',
    'tracking parameters' => 'https://example.com/blog/post?utm_source=x&b=2&fbclid=abc&a=1&UTM_Medium=y',
    'reordered parameters' => 'https://example.com/blog/post?b=2&a=1',
    'default port' => 'https://example.com:443/blog/post?a=1&b=2',
    'trailing dot host' => 'https://example.com./blog/post?a=1&b=2',
    'surrounding space' => "  https://example.com/blog/post?a=1&b=2\n",
    'medium rss source parameter' => 'https://example.com/blog/post?source=rss----2615bd06b42e---4&a=1&b=2',
]);

it('keeps what identifies the page', function () {
    $urls = new UrlCanonicalizer;

    expect($urls->canonicalize('https://example.com/'))->toBe('https://example.com/')
        ->and($urls->canonicalize('https://example.com'))->toBe('https://example.com/')
        ->and($urls->canonicalize('http://example.com:8080/a'))->toBe('http://example.com:8080/a')
        ->and($urls->canonicalize('https://example.com/watch?v=abc123'))->toBe('https://example.com/watch?v=abc123')
        ->and($urls->canonicalize('https://example.com/a?page=2'))->not->toBe($urls->canonicalize('https://example.com/a?page=3'));
});

it('refuses what is not a public web page', function (string $url) {
    expect((new UrlCanonicalizer)->canonicalize($url))->toBeNull();
})->with([
    'javascript' => 'javascript:alert(1)',
    'data' => 'data:text/html,<script>alert(1)</script>',
    'file' => 'file:///etc/passwd',
    'ftp' => 'ftp://example.com/a',
    'no scheme' => 'example.com/a',
    'protocol-relative' => '//example.com/a',
    'ipv4' => 'https://127.0.0.1/a',
    'ipv4 disguised' => 'https://127.1/a',
    'hex ipv4' => 'https://0x7f.1/a',
    'ipv6' => 'https://[::1]/a',
    'single label' => 'http://intranet/a',
    'localhost suffix' => 'https://app.localhost/a',
    'internal suffix' => 'https://wiki.internal/a',
    'control characters' => "https://example.com/a\x00b",
    'embedded whitespace' => 'https://exam ple.com/a',
    'empty' => '',
]);

it('rejects addresses longer than the limit', function () {
    expect((new UrlCanonicalizer)->canonicalize('https://example.com/'.str_repeat('a', 2100)))->toBeNull();
});

it('hashes the page regardless of scheme and www', function () {
    $urls = new UrlCanonicalizer;
    $hash = $urls->hash('https://example.com/a');

    expect($urls->hash('http://example.com/a'))->toBe($hash)
        ->and($urls->hash('https://www.example.com/a'))->toBe($hash)
        ->and($urls->hash('https://example.com/b'))->not->toBe($hash)
        ->and($hash)->toHaveLength(64);
});
