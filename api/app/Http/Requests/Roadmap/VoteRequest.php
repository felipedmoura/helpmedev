<?php

namespace App\Http\Requests\Roadmap;

use App\Http\Requests\FormRequest;

/**
 * @property-read string $voter
 */
final class VoteRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            // A random id the browser generated; the server only ever stores a keyed hash of it.
            'voter' => ['required', 'string', 'uuid'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['voter' => __('attributes.voter')];
    }
}
