<?php

return [
    'required' => 'O campo :attribute é obrigatório.',
    'string' => 'O campo :attribute deve ser um texto.',
    'array' => 'O campo :attribute deve ser uma lista.',
    'list' => 'O campo :attribute deve ser uma lista.',
    'distinct' => 'O campo :attribute tem um valor duplicado.',
    'enum' => 'O :attribute selecionado é inválido.',
    'max' => [
        'array' => 'O campo :attribute não pode ter mais de :max itens.',
        'string' => 'O campo :attribute não pode ter mais de :max caracteres.',
    ],
    'min' => [
        'array' => 'O campo :attribute deve ter pelo menos :min itens.',
    ],
    'public_hostname' => 'O :attribute deve ser um nome de domínio público, como example.com.',
];
