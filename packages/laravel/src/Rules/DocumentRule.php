<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** Base of the document rules: subclasses say how to validate and which translation key explains a failure. */
abstract class DocumentRule implements ValidationRule
{
    abstract protected function passes(string $value): bool;

    /** Translation key under the `helpmedev` namespace, e.g. `helpmedev::validation.cpf`. */
    abstract protected function messageKey(): string;

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ((!is_string($value) && !is_int($value)) || !$this->passes((string) $value)) {
            $fail($this->messageKey())->translate();
        }
    }
}
