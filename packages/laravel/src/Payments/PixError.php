<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

/** Which field made a Pix payload impossible to build. */
enum PixError: string
{
    case Key = 'key';
    case Name = 'name';
    case City = 'city';
    case Amount = 'amount';
    case Txid = 'txid';
    case Size = 'size';
}
