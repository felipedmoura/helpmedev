<?php

return [
    'required' => 'Le champ :attribute est obligatoire.',
    'string' => 'Le champ :attribute doit être un texte.',
    'array' => 'Le champ :attribute doit être une liste.',
    'list' => 'Le champ :attribute doit être une liste.',
    'distinct' => 'Le champ :attribute contient une valeur en double.',
    'enum' => 'Le :attribute sélectionné n\'est pas valide.',
    'max' => [
        'array' => 'Le champ :attribute ne doit pas contenir plus de :max éléments.',
        'string' => 'Le champ :attribute ne doit pas dépasser :max caractères.',
    ],
    'min' => [
        'array' => 'Le champ :attribute doit contenir au moins :min éléments.',
    ],
    'public_hostname' => 'Le :attribute doit être un nom de domaine public, comme example.com.',
];
