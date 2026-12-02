<?php

namespace App\Services\Mcp\Tools;

use App\Data\Mcp\McpToolDefinition;
use App\Data\Web\FilesData;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Web\FilesRequest;
use App\Http\Resources\Web\FilesResultResource;
use App\Rules\PublicUrl;
use App\Services\SiteFilesService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class WebFilesTool implements McpTool
{
    use ValidatesWithFormRequest;

    /**
     * Agents get a short excerpt: the files are third-party text, and a full body costs context and widens the surface
     * for injected instructions. The REST endpoint returns up to 128 KiB per file (256 KiB for the home page).
     */
    private const int BODY_EXCERPT_BYTES = 6000;

    public function __construct(
        private readonly SiteFilesService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::WebFiles;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::SiteFiles;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Site files (home page, robots.txt, sitemap.xml, security.txt, llms.txt)',
            description: 'Reads the public files that describe a website from its own origin: the home page, /robots.txt, /sitemap.xml, /.well-known/security.txt and /llms.txt. Each file reports status, content type, size and, for 2xx text responses, the first '.self::BODY_EXCERPT_BYTES.' bytes of the body. Only these five fixed paths are requested; private and internal addresses are refused.',
            properties: [
                'url' => ['type' => 'string', 'minLength' => 4, 'maxLength' => PublicUrl::MAX_LENGTH, 'description' => 'Any public http(s) URL of the site; only its origin is used. Port 80, 443, 8080 or 8443.'],
            ],
            required: ['url'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(FilesRequest::class, $arguments);
        $payload = (new FilesResultResource($this->service->read(FilesData::fromRequest($form))))->resolve($request);

        $payload['files'] = array_map(static function (array $file): array {
            if (is_string($file['body'] ?? null) && strlen($file['body']) > self::BODY_EXCERPT_BYTES) {
                $file['body'] = mb_strcut($file['body'], 0, self::BODY_EXCERPT_BYTES);
                $file['truncated'] = true;
            }

            return $file;
        }, is_array($payload['files'] ?? null) ? $payload['files'] : []);

        return $payload;
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
