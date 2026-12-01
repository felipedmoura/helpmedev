<?php

namespace App\Services\Content\Connectors;

use App\Enums\Content\ConnectorType;
use Illuminate\Contracts\Container\Container;

/**
 * Explicit map of connector types to their classes, like the MCP tool registry. Adding a source type means one line
 * here, an enum case and the connector class; the ingestion engine does not change.
 */
final class ConnectorRegistry
{
    /** @var array<string, class-string<Connector>> */
    private const array CONNECTORS = [
        ConnectorType::Rss->value => RssConnector::class,
        ConnectorType::HackerNews->value => HackerNewsConnector::class,
        ConnectorType::Devto->value => DevtoConnector::class,
        ConnectorType::GithubRepositories->value => GithubRepositoriesConnector::class,
        ConnectorType::GithubAdvisories->value => GithubAdvisoriesConnector::class,
        ConnectorType::StackExchange->value => StackExchangeConnector::class,
        ConnectorType::HuggingFace->value => HuggingFaceConnector::class,
        ConnectorType::NpmPackages->value => NpmPackagesConnector::class,
        ConnectorType::GitlabProjects->value => GitlabProjectsConnector::class,
    ];

    public function __construct(
        private readonly Container $container,
    ) {}

    public function get(ConnectorType $type): Connector
    {
        return $this->container->make(self::CONNECTORS[$type->value]);
    }

    /**
     * @return list<Connector>
     */
    public function all(): array
    {
        return array_map($this->get(...), ConnectorType::cases());
    }
}
