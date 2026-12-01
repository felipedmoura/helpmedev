<?php

use App\Data\Content\Classification;
use App\Models\ContentSource;
use App\Services\Content\Pipeline\Classifier;
use App\Services\Content\Pipeline\PhraseMatcher;

function classify(array $item = [], array $source = []): Classification
{
    return app(Classifier::class)->classify(normalizedItem($item), ContentSource::factory()->make($source));
}

it('finds technologies and the topics they belong to', function () {
    $result = classify(['title' => 'Laravel 13.44 adds queue improvements', 'summary' => 'Workers retry failed jobs.']);

    expect($result->technologies)->toBe(['laravel'])
        ->and($result->topics)->toContain('frameworks', 'backend')
        ->and($result->evidence['backend']['methods'])->toBe(['technology']);
});

it('weighs the title more than the summary', function () {
    $inTitle = classify(['title' => 'Docker in practice', 'summary' => null]);
    $inSummary = classify(['title' => 'In practice', 'summary' => 'A look at Docker.']);

    expect($inTitle->topics)->toContain('devops')
        ->and($inTitle->evidence['devops']['score'])->toBeGreaterThan($inSummary->evidence['devops']['score'] ?? 0.0);
});

it('does not classify on one passing mention in the summary', function () {
    $result = classify(['title' => 'Shipping our weekly update', 'summary' => 'This week we also touched a bit of CSS.']);

    expect($result->topics)->not->toContain('frontend');
});

it('uses source tags as strong evidence', function () {
    $result = classify(['title' => 'Notes from a long week', 'summary' => null, 'tags' => ['machine-learning', 'Laravel', 'gardening']]);

    expect($result->topics)->toContain('machine_learning', 'frameworks')
        ->and($result->technologies)->toBe(['laravel'])
        ->and($result->evidence['machine_learning']['methods'])->toBe(['source_tag']);
});

it("applies the source's default topics", function () {
    $result = classify(['title' => 'A new checkpoint', 'summary' => null], ['default_topics' => ['artificial_intelligence', 'not_a_topic']]);

    expect($result->topics)->toBe(['artificial_intelligence'])
        ->and($result->evidence['artificial_intelligence']['methods'])->toBe(['default']);
});

it('leaves unrelated text without topics', function () {
    $result = classify(['title' => 'Why I stopped baking sourdough', 'summary' => 'A personal story about flour and patience.']);

    expect($result->isEmpty())->toBeTrue()
        ->and($result->confidence())->toBe(0.0);
});

it('matches whole words only', function () {
    // "reactor", "javascripty" and "godzilla" contain react, javascript and go but are not them.
    $result = classify(['title' => 'The reactor at Godzilla Labs', 'summary' => null]);

    expect($result->technologies)->toBe([]);
});

it('handles technologies with punctuation in their name', function () {
    $result = classify(['title' => 'Comparing C++ and C# with Node.js and ASP.NET', 'summary' => null]);

    expect($result->technologies)->toBe(['cpp', 'csharp', 'dotnet', 'nodejs']);
});

it('prefers the longest phrase', function () {
    $result = classify(['title' => 'GitHub Actions caching tips', 'summary' => null]);

    expect($result->technologies)->toBe(['github-actions']);
});

it('finds keywords with hyphen or space spelling', function () {
    $a = classify(['title' => 'Back-end performance in open-source projects', 'summary' => null]);
    $b = classify(['title' => 'Back end performance in open source projects', 'summary' => null]);

    expect($a->topics)->toBe($b->topics)->and($a->topics)->toContain('backend', 'open_source');
});

it('is deterministic and keeps at most five topics, strongest first', function () {
    $item = [
        'title' => 'Docker Kubernetes Terraform AWS PostgreSQL Redis React Laravel PyTorch OWASP MCP',
        'summary' => 'security vulnerability cve exploit database sql nosql',
    ];

    $first = classify($item);
    $second = classify($item);

    expect($first)->toEqual($second)
        ->and($first->topics)->toHaveCount(5)
        ->and(array_values(array_column($first->evidence, 'score')))->toBe(collect($first->evidence)->pluck('score')->sortDesc()->values()->all());
});

it('keeps the evidence behind every topic and a confidence within 0 and 1', function () {
    $result = classify(['title' => 'Kubernetes security with OWASP guidance', 'summary' => null]);

    foreach ($result->topics as $topic) {
        expect($result->evidence[$topic]['score'])->toBeGreaterThanOrEqual(1.5)
            ->and($result->evidence[$topic]['confidence'])->toBeBetween(0.0, 1.0)
            ->and($result->evidence[$topic]['methods'])->not->toBeEmpty();
    }
});

it('matches phrases between non-letters only', function () {
    $matcher = new PhraseMatcher(['react', 'c++', '.net', 'github actions', 'github']);

    expect($matcher->find('React, reactor and preact'))->toBe(['react'])
        ->and($matcher->find('Using C++ here, also ASP.NET and .NET'))->toBe(['c++', '.net'])
        ->and($matcher->find('github actions vs github'))->toBe(['github actions', 'github'])
        ->and($matcher->find(''))->toBe([])
        ->and((new PhraseMatcher([]))->find('anything'))->toBe([]);
});
