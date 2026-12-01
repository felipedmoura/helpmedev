<?php

namespace App\Services\Content\Pipeline;

use App\Services\Content\Taxonomy;

/**
 * Finds whole phrases in text with one compiled pattern. A phrase matches only between non-letters and non-digits, so
 * "react" is found in "React 20" but not in "reactor", and "c++" and ".net" work although they end or start with
 * punctuation. Text and phrases are compared in the same normal form as {@see Taxonomy::normalize()}.
 */
final class PhraseMatcher
{
    private readonly string $pattern;

    /**
     * @param list<string> $phrases
     */
    public function __construct(array $phrases)
    {
        $normalized = array_values(array_unique(array_filter(array_map(Taxonomy::normalize(...), $phrases), static fn (string $phrase): bool => $phrase !== '')));

        // Longest first: with alternation the first branch that matches wins, so "github actions" must precede "github".
        usort($normalized, static fn (string $a, string $b): int => mb_strlen($b) <=> mb_strlen($a));

        $this->pattern = $normalized === []
            ? '/(*FAIL)/'
            : '/(?<![\pL\pN])(?:'.implode('|', array_map(static fn (string $phrase): string => preg_quote($phrase, '/'), $normalized)).')(?![\pL\pN])/u';
    }

    /**
     * Distinct phrases found in the text (normal form).
     *
     * @return list<string>
     */
    public function find(string $text): array
    {
        $normalized = Taxonomy::normalize($text);

        if ($normalized === '' || preg_match_all($this->pattern, $normalized, $matches) === false) {
            return [];
        }

        return array_values(array_unique($matches[0]));
    }
}
