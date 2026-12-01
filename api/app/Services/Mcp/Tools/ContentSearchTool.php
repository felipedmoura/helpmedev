<?php

namespace App\Services\Mcp\Tools;

use App\Data\Content\SearchData;
use App\Data\Mcp\McpToolDefinition;
use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentSort;
use App\Enums\Content\ContentTopic;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Content\SearchRequest;
use App\Http\Resources\Content\ContentItemResource;
use App\Services\Content\ContentService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class ContentSearchTool implements McpTool
{
    use ValidatesWithFormRequest;

    /** Agents read results in their context window: a short page by default. */
    private const int DEFAULT_PER_PAGE = 10;

    public function __construct(
        private readonly ContentService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::ContentSearch;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::Content;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Search discovered technology content',
            description: 'Searches what HelpMeDev discovers automatically from public APIs and feeds: articles and engineering blog posts, project releases, security advisories, new open-source repositories, research papers, AI models and technical questions, already classified by topic and technology. Every item links to its original page and lists the sources that showed it; summaries are the source\'s own text, never generated, and a date is null when the source gave none. Use it to find what is new about a technology, to follow releases and vulnerabilities, or to discover projects. Filters combine; sort recent|top|relevance (relevance needs q). Use content_topics to see what is trending first.',
            properties: [
                'q' => ['type' => 'string', 'maxLength' => 100, 'description' => 'Words to look for in titles and summaries (web-search syntax: "exact phrase", -excluded).'],
                'topic' => ['type' => 'array', 'items' => ['type' => 'string', 'enum' => ContentTopic::values()], 'maxItems' => 5, 'uniqueItems' => true, 'description' => 'Items about at least one of these topics.'],
                'kind' => ['type' => 'string', 'enum' => ContentKind::values(), 'description' => 'Type of content.'],
                'technology' => ['type' => 'string', 'maxLength' => 40, 'pattern' => '^[a-z0-9]+(-[a-z0-9]+)*$', 'description' => 'A technology id such as laravel, docker, postgresql, mcp, rust (ids appear in results and in content_topics).'],
                'source' => ['type' => 'string', 'maxLength' => 80, 'pattern' => '^[a-z0-9]+(-[a-z0-9]+)*$', 'description' => 'A source slug from content_sources.'],
                'since' => ['type' => 'string', 'pattern' => '^[1-9][0-9]{0,3}[hd]$', 'description' => 'Only items from this window back from now: 24h, 7d.'],
                'sort' => ['type' => 'string', 'enum' => ContentSort::values(), 'default' => 'recent', 'description' => 'recent: newest first. top: highest quality first (quality is not popularity). relevance: best text match (needs q; the default when q is given).'],
                'per_page' => ['type' => 'integer', 'minimum' => 1, 'maximum' => SearchRequest::MAX_PER_PAGE, 'default' => self::DEFAULT_PER_PAGE],
                'page' => ['type' => 'integer', 'minimum' => 1],
            ],
            required: [],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $arguments['per_page'] ??= self::DEFAULT_PER_PAGE;

        $page = $this->service->search(SearchData::fromRequest($this->validated(SearchRequest::class, $arguments)));

        return [
            'data' => ContentItemResource::collection($page->items())->resolve($request),
            'meta' => ['page' => $page->currentPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'last_page' => $page->lastPage()],
        ];
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
