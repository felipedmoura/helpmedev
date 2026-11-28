<?php

namespace App\Http\Requests\Concerns;

/**
 * Drops every input key that has no validation rule, so downstream code only
 * ever sees validated data.
 */
trait FiltersUnvalidated
{
    protected function passedValidation(): void
    {
        $this->getInputSource()->replace($this->validator->validated());
    }
}
