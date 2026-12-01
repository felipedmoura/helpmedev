<?php

use App\Enums\Content\ContentTopic;
use App\Services\Content\Taxonomy;

/**
 * @param array<string, mixed> $override
 * @return array<string, mixed>
 */
function taxonomyData(array $override = []): array
{
    $topics = [];

    foreach (ContentTopic::cases() as $topic) {
        $topics[$topic->value] = ['keywords' => [str_replace('_', ' ', $topic->value)]];
    }

    return [...[
        'topics' => $topics,
        'technologies' => [
            ['id' => 'php', 'name' => 'PHP', 'aliases' => ['php'], 'topics' => ['programming_languages'], 'parents' => []],
            ['id' => 'laravel', 'name' => 'Laravel', 'aliases' => ['laravel'], 'topics' => ['frameworks', 'backend'], 'parents' => ['php']],
        ],
    ], ...$override];
}

it('loads the shipped taxonomy with every topic and a sensible vocabulary', function () {
    $taxonomy = app(Taxonomy::class);

    foreach (ContentTopic::cases() as $topic) {
        expect($taxonomy->keywords()[$topic->value])->not->toBeEmpty();
    }

    expect($taxonomy->technologies())->not->toBeEmpty()
        ->and($taxonomy->technology('laravel')?->name)->toBe('Laravel')
        ->and($taxonomy->ancestors('laravel'))->toBe(['php'])
        ->and($taxonomy->ancestors('mcp'))->toBe(['ai-agents', 'llm'])
        ->and($taxonomy->ancestors('php'))->toBe([]);
});

it('resolves source tags to technologies and topics regardless of spelling', function () {
    $taxonomy = app(Taxonomy::class);

    expect($taxonomy->technologyForTerm('Laravel')?->id)->toBe('laravel')
        ->and($taxonomy->technologyForTerm('  K8s ')?->id)->toBe('kubernetes')
        ->and($taxonomy->technologyForTerm('github-actions')?->id)->toBe('github-actions')
        ->and($taxonomy->technologyForTerm('nothing-like-this'))->toBeNull()
        ->and($taxonomy->topicForTerm('machine-learning'))->toBe(ContentTopic::MachineLearning)
        ->and($taxonomy->topicForTerm('Machine_Learning'))->toBe(ContentTopic::MachineLearning)
        ->and($taxonomy->topicForTerm('devops'))->toBe(ContentTopic::DevOps)
        ->and($taxonomy->topicForTerm('gardening'))->toBeNull();
});

it('only uses known topics, existing parents and unique aliases in the shipped file', function () {
    $taxonomy = app(Taxonomy::class);
    $aliases = [];

    foreach ($taxonomy->technologies() as $technology) {
        expect($technology->topics)->not->toBeEmpty();

        foreach ($technology->aliases as $alias) {
            expect($aliases)->not->toHaveKey($alias);
            $aliases[$alias] = true;
        }
    }
});

it('accepts a minimal valid taxonomy', function () {
    $taxonomy = Taxonomy::fromArray(taxonomyData());

    expect($taxonomy->technologyForTerm('laravel')?->topics)->toBe([ContentTopic::Frameworks, ContentTopic::Backend]);
});

it('rejects a taxonomy that breaks its rules', function (Closure $mutate, string $message) {
    Taxonomy::fromArray($mutate(taxonomyData()));
})->throws(InvalidArgumentException::class)->with([
    'missing topic' => [function (array $data) {
        unset($data['topics']['backend']);

        return $data;
    }, 'backend'],
    'unknown topic' => [function (array $data) {
        $data['topics']['gardening'] = ['keywords' => ['plants']];

        return $data;
    }, 'gardening'],
    'empty keywords' => [function (array $data) {
        $data['topics']['backend']['keywords'] = [];

        return $data;
    }, 'keyword'],
    'uppercase keyword' => [function (array $data) {
        $data['topics']['backend']['keywords'] = ['Backend'];

        return $data;
    }, 'lowercase'],
    'duplicate alias' => [function (array $data) {
        $data['technologies'][1]['aliases'] = ['php'];

        return $data;
    }, 'alias'],
    'unknown parent' => [function (array $data) {
        $data['technologies'][1]['parents'] = ['cobol'];

        return $data;
    }, 'parent'],
    'cycle' => [function (array $data) {
        $data['technologies'][0]['parents'] = ['laravel'];

        return $data;
    }, 'cycle'],
    'unknown technology topic' => [function (array $data) {
        $data['technologies'][0]['topics'] = ['gardening'];

        return $data;
    }, 'topic'],
    'bad id' => [function (array $data) {
        $data['technologies'][0]['id'] = 'Not Kebab';

        return $data;
    }, 'id'],
    'duplicate id' => [function (array $data) {
        $data['technologies'][1]['id'] = 'php';

        return $data;
    }, 'twice'],
]);

it('fails clearly on a missing or malformed file', function (string $contents) {
    $path = tempnam(sys_get_temp_dir(), 'tax');
    file_put_contents($path, $contents);

    try {
        Taxonomy::fromFile($path);
    } finally {
        unlink($path);
    }
})->throws(InvalidArgumentException::class)->with(['not json' => '{nope', 'empty object' => '{}']);

it('reports a missing file', function () {
    Taxonomy::fromFile('/nonexistent/taxonomy.json');
})->throws(InvalidArgumentException::class, 'not found');
