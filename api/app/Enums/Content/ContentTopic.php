<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

/**
 * Topics content is classified into. The taxonomy file (database/data/taxonomy.json) holds the keywords that map
 * text to each of them; the web UI's interest model uses the same values.
 */
enum ContentTopic: string
{
    use Collectable;

    case ArtificialIntelligence = 'artificial_intelligence';
    case MachineLearning = 'machine_learning';
    case Backend = 'backend';
    case Frontend = 'frontend';
    case FullStack = 'full_stack';
    case DevOps = 'devops';
    case CloudComputing = 'cloud_computing';
    case Cybersecurity = 'cybersecurity';
    case Databases = 'databases';
    case ProgrammingLanguages = 'programming_languages';
    case Frameworks = 'frameworks';
    case OpenSource = 'open_source';
    case SoftwareArchitecture = 'software_architecture';
    case DeveloperTools = 'developer_tools';
    case Apis = 'apis';
    case McpAgents = 'mcp_agents';
    case DataEngineering = 'data_engineering';

    public function label(): string
    {
        return __("content.topics.{$this->value}");
    }
}
