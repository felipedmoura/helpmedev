<?php

namespace App\Enums\ExternalResource;

use App\Enums\Concerns\Collectable;

enum ResourceKind: string
{
    use Collectable;

    case Documentation = 'documentation';
    case Reference = 'reference';
    case Learning = 'learning';
    case Tool = 'tool';

    case Library = 'library';
    case Framework = 'framework';
    case Api = 'api';
    case Project = 'project';

    case Cheatsheet = 'cheatsheet';
    case Specification = 'specification';
    case Playground = 'playground';
    case Cli = 'cli';

    public function section(): ResourceSection
    {
        return match ($this) {
            self::Documentation, self::Reference, self::Learning, self::Tool => ResourceSection::Resources,
            self::Library, self::Framework, self::Api, self::Project => ResourceSection::Discover,
            self::Cheatsheet, self::Specification, self::Playground, self::Cli => ResourceSection::Workbench,
        };
    }
}
