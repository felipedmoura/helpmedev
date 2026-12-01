<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\Classification;
use App\Data\Content\NormalizedItem;
use App\Enums\Content\ContentTopic;
use App\Models\ContentSource;
use App\Services\Content\Taxonomy;

/**
 * Deterministic, explainable classification: the same input always gives the same topics, with the evidence kept.
 *
 * Evidence per topic, added up:
 * - a source tag that names a topic or technology: 2.0 ("source_tag")
 * - a technology found in the text: 1.0 × location, plus the topics of that technology ("technology")
 * - a topic keyword found in the text: 0.6 × location ("keyword")
 * - the source's declared default topics: 1.5 ("default")
 * where location is 3 for the title and 1 for the summary. A topic needs {@see self::THRESHOLD} to count, so one
 * passing mention in a summary does not classify an item.
 */
final class Classifier
{
    public const float THRESHOLD = 1.5;

    public const int MAX_TOPICS = 5;

    private const float TITLE_WEIGHT = 3.0;

    private const float SUMMARY_WEIGHT = 1.0;

    private const float SOURCE_TAG_EVIDENCE = 2.0;

    private const float TECHNOLOGY_EVIDENCE = 1.0;

    private const float KEYWORD_EVIDENCE = 0.6;

    private const float DEFAULT_EVIDENCE = 1.5;

    /** Evidence at which confidence reaches 1. */
    private const float SATURATION = 4.0;

    private readonly PhraseMatcher $technologies;

    private readonly PhraseMatcher $keywords;

    /** @var array<string, string> normalized alias → technology id */
    private array $aliasToTechnology = [];

    /** @var array<string, list<string>> normalized keyword → topic values */
    private array $keywordToTopics = [];

    public function __construct(
        private readonly Taxonomy $taxonomy,
    ) {
        foreach ($taxonomy->technologies() as $technology) {
            foreach ($technology->aliases as $alias) {
                $this->aliasToTechnology[Taxonomy::normalize($alias)] = $technology->id;
            }
        }

        foreach ($taxonomy->keywords() as $topic => $terms) {
            foreach ($terms as $term) {
                $this->keywordToTopics[Taxonomy::normalize($term)][] = $topic;
            }
        }

        $this->technologies = new PhraseMatcher(array_keys($this->aliasToTechnology));
        $this->keywords = new PhraseMatcher(array_keys($this->keywordToTopics));
    }

    public function classify(NormalizedItem $item, ContentSource $source): Classification
    {
        /** @var array<string, array{score: float, methods: array<string, true>}> $topics */
        $topics = [];
        $technologies = [];

        $add = static function (string $topic, float $score, string $method) use (&$topics): void {
            $topics[$topic]['score'] = ($topics[$topic]['score'] ?? 0.0) + $score;
            $topics[$topic]['methods'][$method] = true;
        };

        foreach ($item->tags as $tag) {
            if (($technology = $this->taxonomy->technologyForTerm($tag)) !== null) {
                $technologies[$technology->id] = true;

                foreach ($technology->topics as $topic) {
                    $add($topic->value, self::SOURCE_TAG_EVIDENCE, 'source_tag');
                }
            }

            if (($topic = $this->taxonomy->topicForTerm($tag)) !== null) {
                $add($topic->value, self::SOURCE_TAG_EVIDENCE, 'source_tag');
            }
        }

        foreach ([[$item->title, self::TITLE_WEIGHT], [$item->summary ?? '', self::SUMMARY_WEIGHT]] as [$text, $weight]) {
            foreach ($this->technologies->find($text) as $alias) {
                $technology = $this->taxonomy->technology($this->aliasToTechnology[$alias]);

                if ($technology === null) {
                    continue;
                }

                $technologies[$technology->id] = true;

                foreach ($technology->topics as $topic) {
                    $add($topic->value, self::TECHNOLOGY_EVIDENCE * $weight, 'technology');
                }
            }

            foreach ($this->keywords->find($text) as $keyword) {
                foreach ($this->keywordToTopics[$keyword] as $topic) {
                    $add($topic, self::KEYWORD_EVIDENCE * $weight, 'keyword');
                }
            }
        }

        foreach ($source->default_topics as $topic) {
            if (ContentTopic::tryFrom($topic) !== null) {
                $add($topic, self::DEFAULT_EVIDENCE, 'default');
            }
        }

        return $this->result($topics, array_keys($technologies));
    }

    /**
     * @param array<string, array{score: float, methods: array<string, true>}> $topics
     * @param list<string> $technologies
     */
    private function result(array $topics, array $technologies): Classification
    {
        $order = array_flip(ContentTopic::values());

        $kept = array_filter($topics, static fn (array $topic): bool => $topic['score'] >= self::THRESHOLD);

        // Strongest first; ties follow the enum order so the result never depends on discovery order.
        uksort($kept, static fn (string $a, string $b): int => [$kept[$b]['score'], $order[$a]] <=> [$kept[$a]['score'], $order[$b]]);
        $kept = array_slice($kept, 0, self::MAX_TOPICS, preserve_keys: true);

        $evidence = [];

        foreach ($kept as $topic => $entry) {
            $methods = array_keys($entry['methods']);
            sort($methods);

            $evidence[$topic] = [
                'score' => round($entry['score'], 2),
                'confidence' => round(min(1.0, $entry['score'] / self::SATURATION), 2),
                'methods' => $methods,
            ];
        }

        sort($technologies);

        return new Classification(array_keys($evidence), $technologies, $evidence);
    }
}
