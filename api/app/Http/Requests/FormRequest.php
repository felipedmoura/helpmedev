<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\FiltersUnvalidated;
use Illuminate\Foundation\Http\FormRequest as BaseFormRequest;

abstract class FormRequest extends BaseFormRequest
{
    use FiltersUnvalidated;

    /**
     * The API is public; abuse is controlled by rate limiting, not identity.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    abstract public function rules(): array;
}
