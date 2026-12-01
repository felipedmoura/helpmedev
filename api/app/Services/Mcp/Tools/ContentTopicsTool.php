<?php

namespace App\Services\Mcp\Tools;

use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Resources\Content\TopicsResource;
use App\Services\Content\ContentService;
use Illuminate\Http\Request;

final class ContentTopicsTool implements McpTool
{
    public function __construct(
        private readonly ContentService $service,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::ContentTopics;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::Content;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Trending topics and technologies',
            description: 'What the discovered content is about right now: every topic (artificial_intelligence, backend, devops, cybersecurity...) and the most mentioned technologies over the last 30 days, with how many items appeared in the last 48 hours and whether that is above their usual pace (trend 1.0 is usual, trending true when clearly rising). Computed from real data and refreshed every minute. Use the ids with content_search.',
            properties: [],
            required: [],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        return (new TopicsResource($this->service->topics()))->resolve($request);
    }
}
