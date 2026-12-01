<?php

namespace App\Services\Content\Connectors\Support;

/**
 * Light Markdown clean-up for sources that publish Markdown (GitHub advisories), so a summary does not show `##`,
 * fences and link syntax. This is not a Markdown renderer: nothing here produces HTML.
 */
final class PlainMarkdown
{
    public static function strip(string $markdown): string
    {
        $text = (string) preg_replace('/```.*?```/s', ' ', $markdown);
        $text = (string) preg_replace('/!\[([^\]]*)\]\([^)]*\)/', '$1', $text);
        $text = (string) preg_replace('/\[([^\]]+)\]\([^)]*\)/', '$1', $text);
        $text = (string) preg_replace('/^\s{0,3}#{1,6}\s*/m', '', $text);
        $text = (string) preg_replace('/^\s*[-*+]\s+/m', '', $text);
        $text = (string) preg_replace('/(\*\*|__|`|~~)/', '', $text);

        return trim((string) preg_replace('/\s+/', ' ', $text));
    }
}
