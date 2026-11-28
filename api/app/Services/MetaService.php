<?php

namespace App\Services;

use App\Data\Meta\ApiInfo;
use App\Enums\Locale;
use Illuminate\Support\Facades\App;

final class MetaService
{
    public const string API_VERSION = 'v1';

    public function info(): ApiInfo
    {
        $documentationUrl = config('helpmedev.documentation_url');

        return new ApiInfo(
            name: (string) config('app.name'),
            version: (string) config('helpmedev.version'),
            apiVersion: self::API_VERSION,
            locale: Locale::tryFrom(App::getLocale()) ?? Locale::fallback(),
            locales: Locale::cases(),
            documentationUrl: is_string($documentationUrl) && $documentationUrl !== '' ? $documentationUrl : null,
        );
    }
}
