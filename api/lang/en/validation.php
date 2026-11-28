<?php

return [
    'required' => 'The :attribute field is required.',
    'string' => 'The :attribute field must be a string.',
    'array' => 'The :attribute field must be a list.',
    'list' => 'The :attribute field must be a list.',
    'distinct' => 'The :attribute field has a duplicate value.',
    'enum' => 'The selected :attribute is invalid.',
    'max' => [
        'array' => 'The :attribute field must not have more than :max items.',
        'string' => 'The :attribute field must not be greater than :max characters.',
    ],
    'min' => [
        'array' => 'The :attribute field must have at least :min items.',
    ],
    'public_hostname' => 'The :attribute must be a public domain name, such as example.com.',
];
