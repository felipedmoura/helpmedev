<?php

namespace App\Http\Requests\Dns;

use App\Enums\Dns\DnsRecordType;
use App\Http\Requests\FormRequest;
use App\Rules\PublicHostname;
use Illuminate\Validation\Rule;

/**
 * @property-read string $hostname
 * @property-read list<string> $types
 */
final class LookupRequest extends FormRequest
{
    public const int MAX_HOSTNAME_LENGTH = 253;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'hostname' => ['required', 'string', 'max:'.self::MAX_HOSTNAME_LENGTH, new PublicHostname],
            'types' => ['required', 'array', 'list', 'min:1', 'max:'.count(DnsRecordType::cases())],
            'types.*' => ['required', 'string', 'distinct', Rule::enum(DnsRecordType::class)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'hostname' => __('attributes.hostname'),
            'types' => __('attributes.types'),
            'types.*' => __('attributes.type'),
        ];
    }

    protected function prepareForValidation(): void
    {
        $hostname = $this->input('hostname');

        if (is_string($hostname)) {
            $this->merge(['hostname' => rtrim(mb_strtolower(trim($hostname)), '.')]);
        }
    }
}
