<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

enum ContentKind: string
{
    use Collectable;

    case Article = 'article';
    case Discussion = 'discussion';
    case Repository = 'repository';
    case Release = 'release';
    case Advisory = 'advisory';
    case Paper = 'paper';
    case Model = 'model';
    case Question = 'question';
    case Package = 'package';

    public function label(): string
    {
        return __("content.kinds.{$this->value}");
    }

    /**
     * Kinds whose value depends on being recent: without a known date they are held for review, because an
     * undated release or advisory could be years old.
     */
    public function isTimeSensitive(): bool
    {
        return match ($this) {
            self::Release, self::Advisory, self::Article, self::Discussion => true,
            self::Repository, self::Paper, self::Model, self::Question, self::Package => false,
        };
    }
}
