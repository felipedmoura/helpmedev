<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Analysis;

/** How serious a finding is: `ok` good, `info` worth knowing, `warn` weak, `fail` broken or dangerous. */
enum Level: string
{
    case Ok = 'ok';
    case Info = 'info';
    case Warn = 'warn';
    case Fail = 'fail';
}
