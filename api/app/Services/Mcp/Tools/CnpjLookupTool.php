<?php

namespace App\Services\Mcp\Tools;

use App\Data\Br\CnpjData;
use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Br\CnpjRequest;
use App\Http\Resources\Br\CnpjResultResource;
use App\Services\BrLookupService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class CnpjLookupTool implements McpTool
{
    use ValidatesWithFormRequest;

    public function __construct(
        private readonly BrLookupService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::CnpjLookup;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::BrLookup;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Public record of a CNPJ',
            description: 'Returns the public Receita Federal record of a CNPJ (numeric or alphanumeric) via BrasilAPI: legal and trade name, registration status, opening date, CNAE activities, address, Simples/MEI and partners. Validate the number first with br_document_validate (local MCP server).',
            properties: [
                'cnpj' => ['type' => 'string', 'minLength' => 14, 'maxLength' => 18, 'description' => 'CNPJ; punctuation ignored.'],
            ],
            required: ['cnpj'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(CnpjRequest::class, $arguments);

        return (new CnpjResultResource($this->service->cnpj(CnpjData::fromRequest($form))))->resolve($request);
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
