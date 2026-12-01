<?php

namespace App\Services\Mcp\Tools;

use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Resources\Content\SourceResource;
use App\Services\Content\ContentService;
use Illuminate\Http\Request;

final class ContentSourcesTool implements McpTool
{
    public function __construct(
        private readonly ContentService $service,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::ContentSources;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::Content;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Where discovered content comes from',
            description: 'The public APIs and feeds HelpMeDev collects from (official project and vendor blogs and release feeds, GitHub, Hacker News, Dev.to, Stack Exchange, Hugging Face...), with each source\'s homepage, how it is read, whether it is currently working and how many items it contributed. Use it to cite or to filter content_search by source.',
            properties: [],
            required: [],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        return ['data' => SourceResource::collection($this->service->sources())->resolve($request)];
    }
}
