<?php

return [
    'required' => 'The :attribute field is required.',
    'string' => 'The :attribute field must be a string.',
    'array' => 'The :attribute field must be a list.',
    'list' => 'The :attribute field must be a list.',
    'distinct' => 'The :attribute field has a duplicate value.',
    'integer' => 'The :attribute field must be an integer.',
    'enum' => 'The selected :attribute is invalid.',
    'max' => [
        'numeric' => 'The :attribute field must not be greater than :max.',
        'array' => 'The :attribute field must not have more than :max items.',
        'string' => 'The :attribute field must not be greater than :max characters.',
    ],
    'min' => [
        'numeric' => 'The :attribute field must be at least :min.',
        'array' => 'The :attribute field must have at least :min items.',
    ],
    'public_hostname' => 'The :attribute must be a public domain name, such as example.com.',
    'public_url' => 'The :attribute must be a public web address, such as https://example.com.',
    'public_ip' => 'The :attribute must be a public IPv4 or IPv6 address, such as 1.1.1.1.',
    'cep' => 'The :attribute must have 8 digits, such as 01001-000.',
    'cnpj' => 'The :attribute is not valid: check the 14 characters and the two check digits.',
    'regex' => 'The :attribute format is invalid.',
    'not_regex' => 'The :attribute format is invalid.',
    'in' => 'The selected :attribute is invalid.',
];
