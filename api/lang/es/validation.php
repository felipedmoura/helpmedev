<?php

return [
    'required' => 'El campo :attribute es obligatorio.',
    'string' => 'El campo :attribute debe ser un texto.',
    'array' => 'El campo :attribute debe ser una lista.',
    'list' => 'El campo :attribute debe ser una lista.',
    'distinct' => 'El campo :attribute tiene un valor duplicado.',
    'integer' => 'El campo :attribute debe ser un número entero.',
    'enum' => 'El :attribute seleccionado no es válido.',
    'max' => [
        'numeric' => 'El campo :attribute no debe ser mayor que :max.',
        'array' => 'El campo :attribute no debe tener más de :max elementos.',
        'string' => 'El campo :attribute no debe tener más de :max caracteres.',
    ],
    'min' => [
        'numeric' => 'El campo :attribute debe ser al menos :min.',
        'array' => 'El campo :attribute debe tener al menos :min elementos.',
    ],
    'public_hostname' => 'El :attribute debe ser un nombre de dominio público, como example.com.',
    'public_url' => 'El campo :attribute debe ser una dirección web pública, como https://ejemplo.com.',
    'public_ip' => 'El campo :attribute debe ser una dirección IPv4 o IPv6 pública, como 1.1.1.1.',
    'cep' => 'El :attribute debe tener 8 dígitos, como 01001-000.',
    'cnpj' => 'El :attribute no es válido: revisa los 14 caracteres y los dos dígitos verificadores.',
    'regex' => 'El formato de :attribute no es válido.',
    'not_regex' => 'El formato de :attribute no es válido.',
    'in' => 'El :attribute seleccionado no es válido.',
];
