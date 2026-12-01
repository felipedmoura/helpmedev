<?php

return [
    /*
    | Base URL of the HelpMeDev API including the version, e.g. https://your-host/api/v1.
    | There is no default on purpose: point it at your own deployment or the public instance you use.
    */
    'base_url' => env('HELPMEDEV_API_URL'),

    // Seconds to wait for an answer. DNS, RDAP and HTTP inspection can take a few seconds.
    'timeout' => (float) env('HELPMEDEV_TIMEOUT', 15),
];
