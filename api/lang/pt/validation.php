<?php

return [
    'required' => 'O campo :attribute é obrigatório.',
    'string' => 'O campo :attribute deve ser um texto.',
    'array' => 'O campo :attribute deve ser uma lista.',
    'list' => 'O campo :attribute deve ser uma lista.',
    'distinct' => 'O campo :attribute tem um valor duplicado.',
    'integer' => 'O campo :attribute deve ser um número inteiro.',
    'enum' => 'O :attribute selecionado é inválido.',
    'max' => [
        'numeric' => 'O campo :attribute não pode ser maior que :max.',
        'array' => 'O campo :attribute não pode ter mais de :max itens.',
        'string' => 'O campo :attribute não pode ter mais de :max caracteres.',
    ],
    'min' => [
        'numeric' => 'O campo :attribute deve ser no mínimo :min.',
        'array' => 'O campo :attribute deve ter pelo menos :min itens.',
    ],
    'public_hostname' => 'O :attribute deve ser um nome de domínio público, como example.com.',
    'public_url' => 'O campo :attribute deve ser um endereço web público, como https://exemplo.com.br.',
    'public_ip' => 'O campo :attribute deve ser um endereço IPv4 ou IPv6 público, como 1.1.1.1.',
    'cep' => 'O :attribute deve ter 8 dígitos, como 01001-000.',
    'cnpj' => 'O :attribute não é válido: confira os 14 caracteres e os dois dígitos verificadores.',
    'regex' => 'O formato de :attribute é inválido.',
    'not_regex' => 'O formato de :attribute é inválido.',
    'in' => 'O :attribute selecionado é inválido.',
];
