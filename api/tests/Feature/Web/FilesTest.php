<?php

use App\Events\Web\SiteFilesRead;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

const FILES_URI = '/api/v1/tools/web/files';

/**
 * @return array<string, mixed>
 */
function netkitFilesPayload(): array
{
    return [
        'origin' => 'https://example.com',
        'duration_ms' => 240,
        'files' => [
            ['name' => 'home', 'path' => '/', 'final_url' => 'https://example.com/', 'status' => 200, 'content_type' => 'text/html', 'bytes' => 40, 'truncated' => false, 'body' => '<html><head><title>Hi</title></head></html>', 'duration_ms' => 90],
            ['name' => 'robots', 'path' => '/robots.txt', 'final_url' => 'https://example.com/robots.txt', 'status' => 200, 'content_type' => 'text/plain', 'bytes' => 24, 'truncated' => false, 'body' => "User-agent: *\nDisallow: /admin\n", 'duration_ms' => 60],
            ['name' => 'sitemap', 'path' => '/sitemap.xml', 'final_url' => 'https://example.com/sitemap.xml', 'status' => 404, 'bytes' => 0, 'truncated' => false, 'duration_ms' => 50],
            ['name' => 'security', 'path' => '/.well-known/security.txt', 'bytes' => 0, 'truncated' => false, 'error' => 'timeout', 'duration_ms' => 8000],
            ['name' => 'llms', 'path' => '/llms.txt', 'final_url' => 'https://example.com/llms.txt', 'status' => 200, 'content_type' => 'application/pdf', 'bytes' => 0, 'truncated' => false, 'error' => 'unsupported_content', 'duration_ms' => 40],
        ],
    ];
}

function fakeFiles(mixed $payload = null, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/web/files' => Http::response($payload ?? netkitFilesPayload(), $status)]);
}

it('reads the public files of a site through netkit', function () {
    fakeFiles();

    $this->postJson(FILES_URI, ['url' => 'Example.com/some/page'])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.origin', 'https://example.com')
        ->assertJsonPath('data.files.0.name', 'home')
        ->assertJsonPath('data.files.1.body', "User-agent: *\nDisallow: /admin\n")
        ->assertJsonPath('data.files.2.status', 404)
        ->assertJsonPath('data.files.2.body', null)
        ->assertJsonPath('data.files.3.error', 'timeout')
        ->assertJsonPath('data.files.4.error', 'unsupported_content');

    Http::assertSent(fn (Request $request) => $request->url() === 'http://netkit.test/v1/web/files'
        && $request['url'] === 'https://Example.com/some/page'
        && $request->hasHeader(NetkitClient::TOKEN_HEADER, 'testing-token'));
});

it('does not cache results and keeps the URL and the content out of the audit event', function () {
    Event::fake([SiteFilesRead::class]);
    fakeFiles();

    $this->postJson(FILES_URI, ['url' => 'https://example.com'])->assertOk();
    $this->postJson(FILES_URI, ['url' => 'https://example.com'])->assertOk();

    Http::assertSentCount(2);
    Event::assertDispatched(SiteFilesRead::class, fn (SiteFilesRead $event) => $event->found === 2
        && $event->failed === 2
        && !in_array('https://example.com', get_object_vars($event), true));
});

it('rejects URLs that must never be fetched', function (string $url) {
    fakeFiles();

    $this->postJson(FILES_URI, ['url' => $url])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonValidationErrors('url');

    Http::assertNothingSent();
})->with([
    'loopback' => 'http://127.0.0.1/',
    'private ip' => 'http://10.0.0.5/admin',
    'metadata service' => 'http://169.254.169.254/latest/meta-data/',
    'ipv6 literal' => 'http://[::1]/',
    'single label' => 'http://redis/',
    'internal suffix' => 'https://vault.internal/',
    'credentials' => 'https://user:pass@example.com/',
    'ssh port' => 'http://example.com:22/',
    'file scheme' => 'file:///etc/passwd',
    'decimal ip' => 'http://2130706433/',
]);

it('answers 503 when netkit is unreachable or breaks its contract', function (mixed $body, int $status) {
    fakeFiles($body, $status);

    $this->postJson(FILES_URI, ['url' => 'https://example.com'])
        ->assertServiceUnavailable()
        ->assertJsonPath('code', 'service_unavailable');
})->with([
    'server error' => [['error' => ['code' => 'internal_error']], 500],
    'no files' => [['origin' => 'https://example.com', 'duration_ms' => 1, 'files' => []], 200],
    'bad file' => [['origin' => 'https://example.com', 'duration_ms' => 1, 'files' => [['name' => 'home']]], 200],
]);

it('rate limits reads per client', function () {
    fakeFiles();
    $limit = (int) config('helpmedev.rate_limits.site_files');

    for ($i = 0; $i < $limit; $i++) {
        $this->postJson(FILES_URI, ['url' => 'https://example.com'])->assertOk();
    }

    $this->postJson(FILES_URI, ['url' => 'https://example.com'])->assertTooManyRequests();
});
