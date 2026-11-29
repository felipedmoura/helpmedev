<?php

namespace App\Services\Mcp\Tools;

use App\Data\Br\CepData;
use App\Data\Mcp\McpToolDefinition;
use App\Enums\Mcp\McpToolName;
use App\Enums\RateLimit;
use App\Http\Requests\Br\CepRequest;
use App\Http\Resources\Br\CepResultResource;
use App\Services\BrLookupService;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;

final class CepLookupTool implements McpTool
{
    use ValidatesWithFormRequest;

    public function __construct(
        private readonly BrLookupService $service,
        private readonly Container $app,
    ) {}

    public function name(): McpToolName
    {
        return McpToolName::CepLookup;
    }

    public function rateLimit(): RateLimit
    {
        return RateLimit::BrLookup;
    }

    public function definition(): McpToolDefinition
    {
        return new McpToolDefinition(
            name: $this->name(),
            title: 'Address of a Brazilian CEP',
            description: 'Returns state, city, neighborhood, street and IBGE code of a CEP (postal code) via BrasilAPI; outcome found or not_found. The CEP is sent to BrasilAPI by the server.',
            properties: [
                'cep' => ['type' => 'string', 'minLength' => 8, 'maxLength' => 10, 'description' => '8-digit CEP; punctuation ignored.'],
            ],
            required: ['cep'],
        );
    }

    public function call(array $arguments, Request $request): array
    {
        $form = $this->validated(CepRequest::class, $arguments);

        return (new CepResultResource($this->service->cep(CepData::fromRequest($form))))->resolve($request);
    }

    protected function container(): Container
    {
        return $this->app;
    }
}
