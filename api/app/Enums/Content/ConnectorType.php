<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

/**
 * Implemented connectors. A new source type adds a case here, a class registered in the ConnectorRegistry and
 * fixtures; the ingestion engine does not change (see docs/guides/adding-a-content-connector.md).
 */
enum ConnectorType: string
{
    use Collectable;

    case Rss = 'rss';
    case HackerNews = 'hacker_news';
    case Devto = 'devto';
    case GithubRepositories = 'github_repositories';
    case GithubAdvisories = 'github_advisories';
    case StackExchange = 'stack_exchange';
    case HuggingFace = 'hugging_face';
    case NpmPackages = 'npm_packages';
    case GitlabProjects = 'gitlab_projects';
}
