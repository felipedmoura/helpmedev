<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

use InvalidArgumentException;

final class InvalidPixException extends InvalidArgumentException
{
    public function __construct(public readonly PixError $error)
    {
        parent::__construct("The Pix {$error->value} is not valid.");
    }
}
