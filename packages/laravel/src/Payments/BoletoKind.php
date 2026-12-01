<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

enum BoletoKind: string
{
    case Bank = 'bank';
    case Utility = 'utility';
}
