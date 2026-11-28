<?php

return [

    /*
    | Internal Go service for network tooling. Reachable only on the internal
    | Docker network; the token is an additional shared-secret check.
    */
    'netkit' => [
        'url' => env('NETKIT_URL', 'http://netkit:8080'),
        'token' => env('NETKIT_TOKEN'),
        'timeout' => (float) env('NETKIT_TIMEOUT', 5),
        'connect_timeout' => (float) env('NETKIT_CONNECT_TIMEOUT', 1),
    ],

];
