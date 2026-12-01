<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\DiscoveredItem;
use App\Data\Content\NormalizedItem;
use Carbon\CarbonImmutable;
use Dom\HTMLDocument;
use Throwable;

/**
 * Turns what a source sent into plain text and a canonical identity. HTML is never stored or rendered: it is parsed
 * with a spec-compliant HTML5 parser (no entity loading, no network) and only its text is kept.
 */
final class ContentNormalizer
{
    public const int TITLE_LIMIT = 300;

    public const int SUMMARY_LIMIT = 500;

    public const int AUTHOR_LIMIT = 120;

    /** Text sources put where they have nothing to say; keeping it would present noise as a description. */
    private const array PLACEHOLDERS = ['no content', 'no content.', 'n/a', 'null', 'undefined'];

    public function __construct(
        private readonly UrlCanonicalizer $urls,
    ) {}

    /**
     * @return NormalizedItem|null Null when the URL cannot be canonicalized (the validator rejects those first).
     */
    public function normalize(DiscoveredItem $item): ?NormalizedItem
    {
        $url = $this->urls->canonicalize($item->url);

        if ($url === null) {
            return null;
        }

        $title = $this->limit($this->plainText($item->title), self::TITLE_LIMIT);
        $summary = $this->summary($item->summary, $title);

        return new NormalizedItem(
            kind: $item->kind,
            externalId: mb_substr($item->externalId, 0, 255),
            title: $title,
            summary: $summary,
            url: $url,
            urlHash: $this->urls->hash($url),
            mentionUrl: ($item->mentionUrl === null ? null : $this->urls->canonicalize($item->mentionUrl)) ?? $url,
            titleFingerprint: TitleTokens::fingerprint($title),
            contentHash: hash('sha256', $title."\n".($summary ?? '')),
            publishedAt: $this->plausibleDate($item->publishedAt),
            author: $this->author($item->author),
            language: $this->language($item->language),
            tags: $this->tags($item->tags),
            metrics: $item->metrics,
            engagement: $item->engagement === null ? null : max(0.0, min(1.0, $item->engagement)),
        );
    }

    /**
     * Visible text of a fragment of HTML (or of plain text): tags, scripts and styles dropped, entities decoded,
     * whitespace collapsed.
     */
    public function plainText(?string $input): string
    {
        if ($input === null || trim($input) === '') {
            return '';
        }

        $text = str_contains($input, '<') ? $this->textOfHtml($input) : html_entity_decode($input, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        // Control characters (including bidi overrides and zero-width characters) have no place in a title.
        $text = (string) preg_replace('/[\p{Cc}\p{Cf}]+/u', ' ', $text);

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }

    private function textOfHtml(string $html): string
    {
        // Block boundaries become spaces so "<p>one</p><p>two</p>" does not read "onetwo".
        $spaced = (string) preg_replace('~</(p|div|li|h[1-6]|tr|td|blockquote|pre|section|article)>|<br\s*/?>~i', '$0 ', $html);

        try {
            $document = HTMLDocument::createFromString('<!DOCTYPE html><body>'.$spaced, LIBXML_NOERROR);
        } catch (Throwable) {
            return strip_tags($html);
        }

        foreach (['script', 'style', 'noscript', 'template', 'iframe', 'object', 'embed'] as $tag) {
            foreach (iterator_to_array($document->getElementsByTagName($tag)) as $node) {
                $node->remove();
            }
        }

        return (string) $document->body?->textContent;
    }

    private function summary(?string $raw, string $title): ?string
    {
        $text = $this->plainText($raw);
        // WordPress feeds append a "The post X appeared first on Y." line: a link-back, not content.
        $text = trim((string) preg_replace('/\s*The post .{0,300}? appeared first on .{0,150}$/su', '', $text));

        if ($text === '' || in_array(mb_strtolower($text), self::PLACEHOLDERS, true) || mb_strtolower($text) === mb_strtolower($title)) {
            return null;
        }

        return $this->limit($text, self::SUMMARY_LIMIT);
    }

    /** Cuts at a word boundary and marks the cut, so a truncated summary never reads as complete. */
    private function limit(string $text, int $max): string
    {
        if (mb_strlen($text) <= $max) {
            return $text;
        }

        $cut = mb_substr($text, 0, $max - 1);
        $space = mb_strrpos($cut, ' ');

        return rtrim($space !== false && $space > $max * 0.6 ? mb_substr($cut, 0, $space) : $cut, " \t\n,.;:-").'…';
    }

    /** A date in the future (a clock or timezone mistake) is dropped, never "corrected". */
    private function plausibleDate(?CarbonImmutable $date): ?CarbonImmutable
    {
        return $date !== null && $date->lessThanOrEqualTo(CarbonImmutable::now()->addHour()) ? $date : null;
    }

    private function author(?string $author): ?string
    {
        $text = $this->limit($this->plainText($author), self::AUTHOR_LIMIT);

        return $text === '' ? null : $text;
    }

    private function language(?string $language): ?string
    {
        $code = strtolower(substr(trim((string) $language), 0, 8));

        return preg_match('/^[a-z]{2,3}(-[a-z0-9]{2,4})?$/', $code) === 1 ? $code : null;
    }

    /**
     * @param list<string> $tags
     * @return list<string>
     */
    private function tags(array $tags): array
    {
        $clean = [];

        foreach ($tags as $tag) {
            $text = mb_strtolower($this->limit($this->plainText($tag), 60));

            if ($text !== '') {
                $clean[$text] = true;
            }
        }

        return array_slice(array_keys($clean), 0, 20);
    }
}
