<?php

return [
    'required' => 'Le champ :attribute est obligatoire.',
    'string' => 'Le champ :attribute doit être un texte.',
    'array' => 'Le champ :attribute doit être une liste.',
    'list' => 'Le champ :attribute doit être une liste.',
    'distinct' => 'Le champ :attribute contient une valeur en double.',
    'integer' => 'Le champ :attribute doit être un entier.',
    'enum' => 'Le :attribute sélectionné n\'est pas valide.',
    'max' => [
        'numeric' => 'Le champ :attribute ne doit pas dépasser :max.',
        'array' => 'Le champ :attribute ne doit pas contenir plus de :max éléments.',
        'string' => 'Le champ :attribute ne doit pas dépasser :max caractères.',
    ],
    'min' => [
        'numeric' => 'Le champ :attribute doit être au moins :min.',
        'array' => 'Le champ :attribute doit contenir au moins :min éléments.',
    ],
    'public_hostname' => 'Le :attribute doit être un nom de domaine public, comme example.com.',
    'public_url' => 'Le champ :attribute doit être une adresse web publique, comme https://exemple.fr.',
    'public_ip' => 'Le champ :attribute doit être une adresse IPv4 ou IPv6 publique, comme 1.1.1.1.',
    'cep' => 'Le :attribute doit comporter 8 chiffres, par exemple 01001-000.',
    'cnpj' => 'Le :attribute n’est pas valide : vérifiez les 14 caractères et les deux chiffres de contrôle.',
    'regex' => 'Le format de :attribute n’est pas valide.',
    'not_regex' => 'Le format de :attribute est invalide.',
    'in' => 'Le :attribute sélectionné est invalide.',
];
