<?php

namespace App\Services\Content\Connectors;

use App\Data\Content\DiscoveredItem;
use App\Data\Content\FetchBatch;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Enums\Content\IngestionErrorCode;
use App\Exceptions\Content\SourceFailedException;
use App\Models\ContentSource;
use App\Services\Content\Connectors\Support\Json;
use Closure;
use Illuminate\Validation\Rule;
use SimpleXMLElement;

/**
 * RSS 2.0 and Atom feeds: engineering blogs, release feeds (GitHub `releases.atom`, PyPI, php.net), news sites.
 *
 * Config: `feed_url` (https, the final URL: netkit refuses redirects to other hosts), `kind`, `title_prefix` (for
 * feeds whose titles are bare versions: "v13.44.1" becomes "Laravel v13.44.1"), `strip_summary_prefix` (a regex for
 * boilerplate a feed puts before its text, e.g. arXiv's "Announce Type"), `tags` (labels for every item, such as the
 * project's name), `max_items`.
 */
final class RssConnector implements Connector
{
    private const string NS_DC = 'http://purl.org/dc/elements/1.1/';

    private const string NS_CONTENT = 'http://purl.org/rss/1.0/modules/content/';

    public function type(): ConnectorType
    {
        return ConnectorType::Rss;
    }

    public static function configRules(): array
    {
        return [
            'feed_url' => ['required', 'string', 'max:2048', self::httpsUrl(...)],
            'kind' => ['sometimes', Rule::enum(ContentKind::class)],
            'title_prefix' => ['sometimes', 'nullable', 'string', 'max:80'],
            'strip_summary_prefix' => ['sometimes', 'nullable', 'string', 'max:200', self::regex(...)],
            'tags' => ['sometimes', 'array', 'max:10'],
            'tags.*' => ['string', 'max:40'],
            'max_items' => ['sometimes', 'integer', 'min:1', 'max:500'],
        ];
    }

    public function allowedHosts(ContentSource $source): array
    {
        return [strtolower((string) parse_url((string) ($source->config['feed_url'] ?? ''), PHP_URL_HOST))];
    }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $cursor = $source->cursor;

        $result = $http->get(
            (string) $source->config['feed_url'],
            accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8',
            etag: is_string($cursor['etag'] ?? null) ? $cursor['etag'] : null,
            lastModified: is_string($cursor['last_modified'] ?? null) ? $cursor['last_modified'] : null,
        );

        if ($result->isNotModified()) {
            return FetchBatch::notModified($cursor);
        }

        [$items, $malformed] = $this->parse($result->body, $source);

        return new FetchBatch(
            items: $items,
            cursor: array_filter(['etag' => $result->etag, 'last_modified' => $result->lastModified]),
            malformed: $malformed,
        );
    }

    /**
     * @return array{0: list<DiscoveredItem>, 1: int} Items (newest first, capped) and how many entries were unusable.
     *
     * @throws SourceFailedException
     */
    private function parse(string $xml, ContentSource $source): array
    {
        // Feeds have no use for custom entities. Refusing them keeps entity-expansion attacks away from the parser.
        if (stripos($xml, '<!ENTITY') !== false) {
            throw new SourceFailedException(IngestionErrorCode::InvalidPayload);
        }

        $previous = libxml_use_internal_errors(true);

        try {
            $document = simplexml_load_string($xml, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOCDATA | LIBXML_NOERROR | LIBXML_NOWARNING);
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }

        if ($document === false) {
            throw new SourceFailedException(IngestionErrorCode::InvalidPayload);
        }

        $isAtom = match ($document->getName()) {
            'rss' => false,
            'feed' => true,
            default => throw new SourceFailedException(IngestionErrorCode::InvalidPayload),
        };

        $entries = $isAtom ? $document->entry : $document->channel->item;
        $items = [];
        $malformed = 0;

        foreach ($entries as $entry) {
            $item = $isAtom ? $this->atomItem($entry, $source) : $this->rssItem($entry, $source);

            if ($item === null) {
                $malformed++;

                continue;
            }

            $items[] = $item;
        }

        // Newest first, undated last, then the original order; keeps the cap from dropping the freshest entries.
        usort($items, static fn (DiscoveredItem $a, DiscoveredItem $b): int => ($b->publishedAt?->getTimestamp() ?? 0) <=> ($a->publishedAt?->getTimestamp() ?? 0));

        $cap = (int) ($source->config['max_items'] ?? config('helpmedev.content.max_items_per_run'));

        return [array_slice($items, 0, max(1, $cap)), $malformed];
    }

    private function rssItem(SimpleXMLElement $item, ContentSource $source): ?DiscoveredItem
    {
        $dc = $item->children(self::NS_DC);
        $content = $item->children(self::NS_CONTENT);

        $guid = trim((string) $item->guid);
        $link = trim((string) $item->link);
        $link = $link !== '' ? $link : (str_starts_with($guid, 'http') ? $guid : '');

        $categories = [];

        foreach ($item->category as $category) {
            $categories[] = (string) $category;
        }

        return $this->build(
            source: $source,
            id: $guid !== '' ? $guid : $link,
            title: (string) $item->title,
            url: $link,
            summary: $this->firstFilled((string) $item->description, (string) $content->encoded),
            date: $this->firstFilled((string) $item->pubDate, (string) $dc->date),
            author: $this->firstFilled((string) $dc->creator, (string) $item->author),
            tags: $categories,
        );
    }

    private function atomItem(SimpleXMLElement $entry, ContentSource $source): ?DiscoveredItem
    {
        $link = '';

        foreach ($entry->link as $candidate) {
            $rel = (string) $candidate['rel'];
            $href = trim((string) $candidate['href']);

            if ($href !== '' && ($rel === '' || $rel === 'alternate')) {
                $link = $href;

                break;
            }
        }

        $categories = [];

        foreach ($entry->category as $category) {
            $categories[] = (string) $category['term'];
        }

        $id = trim((string) $entry->id);

        // Some feeds (php.net) only link downloads; their id is the address of the release page.
        $link = $link !== '' ? $link : (preg_match('~^https?://~i', $id) === 1 ? $id : '');

        return $this->build(
            source: $source,
            id: $id !== '' ? $id : $link,
            title: (string) $entry->title,
            url: $link,
            summary: $this->firstFilled((string) $entry->summary, (string) $entry->content),
            date: $this->firstFilled((string) $entry->published, (string) $entry->updated),
            author: (string) $entry->author->name,
            tags: $categories,
        );
    }

    /**
     * @param list<string> $tags
     */
    private function build(ContentSource $source, string $id, string $title, string $url, ?string $summary, ?string $date, ?string $author, array $tags): ?DiscoveredItem
    {
        $title = trim($title);

        if ($title === '' || $url === '' || $id === '') {
            return null;
        }

        $prefix = trim((string) ($source->config['title_prefix'] ?? ''));

        if ($prefix !== '' && !str_starts_with(mb_strtolower($title), mb_strtolower($prefix))) {
            $title = "{$prefix} {$title}";
        }

        $pattern = $source->config['strip_summary_prefix'] ?? null;

        if ($summary !== null && is_string($pattern) && $pattern !== '') {
            $summary = (string) preg_replace($pattern, '', $summary, 1);
        }

        /** @var list<string> $configured */
        $configured = array_values(array_filter((array) ($source->config['tags'] ?? []), is_string(...)));

        return new DiscoveredItem(
            kind: ContentKind::tryFrom((string) ($source->config['kind'] ?? '')) ?? ContentKind::Article,
            externalId: $id,
            title: $title,
            url: $url,
            summary: $summary,
            publishedAt: Json::date($date),
            author: $author !== null && trim($author) !== '' ? trim($author) : null,
            tags: [...$configured, ...array_map(trim(...), $tags)],
        );
    }

    private function firstFilled(string ...$values): ?string
    {
        foreach ($values as $value) {
            if (trim($value) !== '') {
                return trim($value);
            }
        }

        return null;
    }

    /**
     * @param Closure(string): mixed $fail
     */
    private static function httpsUrl(string $attribute, mixed $value, Closure $fail): void
    {
        $parts = is_string($value) ? parse_url($value) : false;

        if ($parts === false || ($parts['scheme'] ?? '') !== 'https' || !isset($parts['host']) || isset($parts['user']) || isset($parts['port'])) {
            $fail('The :attribute must be an https URL on the default port.');
        }
    }

    /**
     * @param Closure(string): mixed $fail
     */
    private static function regex(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && $value !== '' && @preg_match($value, '') === false) {
            $fail('The :attribute must be a valid regular expression with delimiters.');
        }
    }
}
