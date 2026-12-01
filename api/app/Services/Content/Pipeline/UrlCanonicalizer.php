<?php

namespace App\Services\Content\Pipeline;

/**
 * One address per page: the same article linked with tracking parameters, a fragment or a trailing slash must
 * resolve to the same canonical URL and hash, so it is stored once.
 */
final class UrlCanonicalizer
{
    public const int MAX_LENGTH = 2048;

    /** Parameters that identify the visit, never the page. */
    private const array TRACKING_PARAMETERS = [
        'fbclid', 'gclid', 'dclid', 'msclkid', 'mc_cid', 'mc_eid', 'ref', 'ref_src', 'ref_url', 'source', 'igshid', '_hsenc', '_hsmi',
    ];

    /**
     * @return string|null Null for anything that is not a public-looking http(s) page address.
     */
    public function canonicalize(string $url): ?string
    {
        $url = trim($url);

        if ($url === '' || strlen($url) > self::MAX_LENGTH || preg_match('/[\x00-\x20\x7f]/', $url) === 1) {
            return null;
        }

        $parts = parse_url($url);

        if ($parts === false || !isset($parts['scheme'], $parts['host'])) {
            return null;
        }

        $scheme = strtolower($parts['scheme']);
        $host = rtrim(strtolower($parts['host']), '.');

        if (!in_array($scheme, ['http', 'https'], true) || !$this->isPublicHost($host)) {
            return null;
        }

        $port = $parts['port'] ?? null;
        $defaultPort = $scheme === 'https' ? 443 : 80;
        $path = $parts['path'] ?? '/';
        $path = $path === '/' ? '/' : rtrim($path, '/');

        $canonical = "{$scheme}://{$host}".($port !== null && $port !== $defaultPort ? ":{$port}" : '').$path;
        $query = $this->cleanQuery($parts['query'] ?? '');

        $canonical .= $query === '' ? '' : "?{$query}";

        return strlen($canonical) > self::MAX_LENGTH ? null : $canonical;
    }

    /**
     * Identity of a canonical URL, ignoring the scheme and a leading `www.`: http and https, with or without www,
     * are the same page for deduplication.
     */
    public function hash(string $canonicalUrl): string
    {
        $withoutScheme = (string) preg_replace('~^https?://(www\.)?~', '', $canonicalUrl);

        return hash('sha256', $withoutScheme);
    }

    private function isPublicHost(string $host): bool
    {
        if ($host === '' || !str_contains($host, '.') || str_starts_with($host, '[') || filter_var($host, FILTER_VALIDATE_IP) !== false) {
            return false;
        }

        $tld = substr($host, (int) strrpos($host, '.') + 1);

        // A last label without letters is an IPv4 literal in disguise (127.1, 0x7f.1).
        if (preg_match('/\p{L}/u', $tld) !== 1) {
            return false;
        }

        return !in_array($tld, ['localhost', 'local', 'localdomain', 'internal', 'intranet', 'lan', 'home', 'corp', 'private', 'test', 'invalid', 'example', 'onion', 'arpa'], true);
    }

    private function cleanQuery(string $query): string
    {
        if ($query === '') {
            return '';
        }

        $pairs = [];

        foreach (explode('&', $query) as $pair) {
            if ($pair === '') {
                continue;
            }

            $name = strtolower((string) urldecode(explode('=', $pair, 2)[0]));

            if (str_starts_with($name, 'utm_') || in_array($name, self::TRACKING_PARAMETERS, true)) {
                continue;
            }

            $pairs[] = $pair;
        }

        sort($pairs);

        return implode('&', $pairs);
    }
}
