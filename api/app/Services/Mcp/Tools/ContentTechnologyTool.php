<?php

namespace App\Services\Mcp\Tools;

use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Resources\Content\TechnologyResource;
use App\Services\Content\ContentService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

final class ContentTechnologyTool implements McpTool
{
    public function __construct(
        private readonly ContentService $service,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::ContentTechnology;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::Content;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'How a technology connects to others',
            description: 'Explores one technology: its topics, what it builds on (laravel builds on php), what builds on it, the technologies discovered content mentions together with it and how many items appeared in the last 30 days. Relations come from a maintained taxonomy and from real content, nothing is guessed. Use technology ids from content_topics or from content_search results, then pass them to content_search to read about them.',
            properties: [
                'id' => ['type' => 'string', 'maxLength' => 40, 'pattern' => '^[a-z0-9]+(-[a-z0-9]+)*$', 'description' => 'Technology id, such as laravel, docker, postgresql, mcp, rust.'],
            ],
            required: ['id'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $id = is_string($arguments['id'] ?? null) ? $arguments['id'] : '';
        $profile = $this->service->technology($id);

        if ($profile === null) {
            throw ValidationException::withMessages(['id' => __('validation.enum', ['attribute' => __('attributes.technology')])]);
        }

        return (new TechnologyResource($profile))->resolve($request);
    }
}
