<?php

namespace App\Services\Content\Pipeline;

use Normalizer;

/**
 * Comparable form of a title, to recognize the same story under slightly different headlines.
 */
final class TitleTokens
{
    /** Words that carry no identity and differ between outlets ("Show HN:", "The"). */
    private const array STOPWORDS = ['the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'is', 'are', 'with', 'show', 'hn', 'ask', 'how', 'why', 'what'];

    /**
     * Lowercase words without accents or punctuation, stopwords removed.
     *
     * @return list<string>
     */
    public static function of(string $title): array
    {
        $title = mb_strtolower($title);
        $decomposed = class_exists(Normalizer::class) ? Normalizer::normalize($title, Normalizer::FORM_KD) : $title;
        $plain = (string) preg_replace('/\p{Mn}+/u', '', $decomposed === false ? $title : $decomposed);
        preg_match_all('/[\p{L}\p{N}][\p{L}\p{N}+#.]*/u', $plain, $matches);

        $tokens = array_map(static fn (string $token): string => rtrim($token, '.'), $matches[0]);

        return array_values(array_filter($tokens, static fn (string $token): bool => $token !== '' && !in_array($token, self::STOPWORDS, true)));
    }

    public static function fingerprint(string $title): string
    {
        return hash('sha256', implode(' ', self::of($title)));
    }

    /**
     * Share of distinct tokens two titles have in common (0-1).
     *
     * @param list<string> $a
     * @param list<string> $b
     */
    public static function similarity(array $a, array $b): float
    {
        $setA = array_flip($a);
        $setB = array_flip($b);
        $union = count($setA + $setB);

        return $union === 0 ? 0.0 : count(array_intersect_key($setA, $setB)) / $union;
    }
}
