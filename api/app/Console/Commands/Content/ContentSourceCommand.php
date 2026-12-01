<?php

namespace App\Console\Commands\Content;

use App\Models\ContentSource;
use App\Services\Content\ContentSourceService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('content:source {slug : Source slug} {--enable : Turn the source on} {--disable : Turn the source off}')]
#[Description('Turn a content source on or off (until the next content:sources-sync)')]
final class ContentSourceCommand extends Command
{
    public function handle(ContentSourceService $sources): int
    {
        if ($this->option('enable') === $this->option('disable')) {
            $this->error('Pass exactly one of --enable or --disable.');

            return self::FAILURE;
        }

        $source = ContentSource::query()->where('slug', (string) $this->argument('slug'))->first();

        if ($source === null) {
            $this->error('No such source. See `content:status`.');

            return self::FAILURE;
        }

        $sources->setEnabled($source, (bool) $this->option('enable'));

        $this->info("{$source->slug} is now ".($source->enabled ? 'enabled' : 'disabled').'.');
        $this->line('This lasts until the next `content:sources-sync` (every deploy). To change it for good, set "enabled" in database/data/content-sources.json.');

        return self::SUCCESS;
    }
}
