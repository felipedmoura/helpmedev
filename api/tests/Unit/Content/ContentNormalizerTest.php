<?php

use App\Services\Content\Pipeline\ContentNormalizer;
use Carbon\CarbonImmutable;

it('reduces HTML to plain text and never keeps markup', function () {
    $text = app(ContentNormalizer::class)->plainText('<p>First <b>point</b>.</p><p>Second&nbsp;one &amp; <a href="https://x.test">link</a></p><script>alert(1)</script><style>p{}</style>');

    expect($text)->toBe('First point. Second one & link');
});

it('decodes entities in plain text such as Stack Exchange titles', function () {
    expect(app(ContentNormalizer::class)->plainText('How can I use &#39;static&#39; in PHP &amp; Laravel?'))->toBe("How can I use 'static' in PHP & Laravel?");
});

it('removes hostile content from titles and summaries', function () {
    $item = normalizedItem([
        'title' => '<img src=x onerror=alert(1)>Real <script>steal()</script>title',
        'summary' => '<iframe src="https://evil.test"></iframe>Safe text<object data="x"></object>',
    ]);

    expect($item->title)->toBe('Real title')
        ->and($item->summary)->toBe('Safe text');
});

it('strips control, zero-width and direction-override characters', function () {
    $item = normalizedItem(['title' => "Pay\u{202E}pal\u{200B} login\x07 page"]);

    expect($item->title)->toBe('Pay pal login page');
});

it('cuts long text at a word boundary and says so', function () {
    $item = normalizedItem([
        'title' => str_repeat('word ', 100),
        'summary' => str_repeat('A sentence about queues. ', 60),
    ]);

    expect(mb_strlen($item->title))->toBeLessThanOrEqual(300)
        ->and(mb_strlen((string) $item->summary))->toBeLessThanOrEqual(500)
        ->and($item->title)->toEndWith('…')
        ->and($item->summary)->toEndWith('…')
        ->and($item->summary)->not->toContain('quel…');
});

it('drops summaries that say nothing', function (?string $summary) {
    expect(normalizedItem(['summary' => $summary])->summary)->toBeNull();
})->with([
    'null' => [null],
    'empty' => [''],
    'whitespace' => ["  \n "],
    'github placeholder' => ['No content.'],
    'repeats the title' => ['Laravel 13.44 adds queue improvements'],
    'only markup' => ['<p> </p>'],
]);

it('removes the WordPress link-back line', function () {
    $item = normalizedItem(['summary' => '<p>How Copilot code review combines reviewers.</p> <p>The post <a href="https://github.blog/x">More agents</a> appeared first on <a href="https://github.blog">The GitHub Blog</a>.</p>']);

    expect($item->summary)->toBe('How Copilot code review combines reviewers.');
});

it('never invents or keeps an impossible date', function () {
    $future = normalizedItem(['publishedAt' => CarbonImmutable::now()->addDays(3)]);
    $past = normalizedItem(['publishedAt' => CarbonImmutable::parse('2026-11-01T10:00:00Z')]);
    $none = normalizedItem(['publishedAt' => null]);

    expect($future->publishedAt)->toBeNull()
        ->and($past->publishedAt?->toIso8601String())->toBe('2026-11-01T10:00:00+00:00')
        ->and($none->publishedAt)->toBeNull();
});

it('gives the same identity to the same story and a different one to another', function () {
    $a = normalizedItem(['url' => 'https://example.com/post?utm_source=feed', 'title' => 'The Rust 1.100 release']);
    $b = normalizedItem(['url' => 'https://www.example.com/post/', 'title' => 'Rust 1.100 release!']);
    $c = normalizedItem(['url' => 'https://example.com/other', 'title' => 'Something else entirely']);

    expect($a->urlHash)->toBe($b->urlHash)
        ->and($a->titleFingerprint)->toBe($b->titleFingerprint)
        ->and($a->url)->toBe('https://example.com/post')
        ->and($c->urlHash)->not->toBe($a->urlHash)
        ->and($c->titleFingerprint)->not->toBe($a->titleFingerprint);
});

it('links a discussion item to its own page when given one, and to the content otherwise', function () {
    $withDiscussion = normalizedItem(['url' => 'https://example.com/article', 'mentionUrl' => 'https://news.ycombinator.com/item?id=1']);
    $without = normalizedItem(['url' => 'https://example.com/article']);

    expect($withDiscussion->mentionUrl)->toBe('https://news.ycombinator.com/item?id=1')
        ->and($without->mentionUrl)->toBe('https://example.com/article');
});

it('cleans tags, author and language', function () {
    $item = normalizedItem([
        'tags' => ['PHP', ' php ', '<b>Laravel</b>', '', 'Machine-Learning'],
        'author' => '  <i>Taylor</i> Otwell ',
        'language' => 'EN-us',
    ]);

    expect($item->tags)->toBe(['php', 'laravel', 'machine-learning'])
        ->and($item->author)->toBe('Taylor Otwell')
        ->and($item->language)->toBe('en-us')
        ->and(normalizedItem(['language' => 'not a language!'])->language)->toBeNull();
});

it('returns nothing for an item whose URL cannot be used', function () {
    expect(app(ContentNormalizer::class)->normalize(discoveredItem(['url' => 'javascript:alert(1)'])))->toBeNull();
});

it('keeps engagement within 0 and 1', function () {
    expect(normalizedItem(['engagement' => 7.5])->engagement)->toBe(1.0)
        ->and(normalizedItem(['engagement' => -2.0])->engagement)->toBe(0.0)
        ->and(normalizedItem(['engagement' => null])->engagement)->toBeNull();
});
