<?php

namespace App\Http\Requests\Tls;

use App\Http\Requests\FormRequest;
use App\Rules\PublicHostname;
use Illuminate\Validation\Rule;

/**
 * @property-read string $hostname
 */
final class CheckRequest extends FormRequest
{
    public const int DEFAULT_PORT = 443;

    /**
     * TLS-on-connect ports only (HTTPS, SMTPS, LDAPS, DoT, IMAPS, POP3S, alternate HTTPS). Mirrors netkit's allow-list;
     * STARTTLS ports are excluded so the tool cannot be used to probe arbitrary services.
     *
     * @var list<int>
     */
    public const array PORTS = [443, 465, 636, 853, 993, 995, 8443];

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'hostname' => ['required', 'string', 'max:253', 'not_regex:/_/', new PublicHostname],
            'port' => ['sometimes', 'nullable', 'integer', Rule::in(self::PORTS)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['hostname' => __('attributes.hostname'), 'port' => __('attributes.port')];
    }

    /**
     * People paste "https://example.com:8443/path": keep the host, and the port unless one was sent explicitly.
     */
    protected function prepareForValidation(): void
    {
        $hostname = $this->input('hostname');

        if (!is_string($hostname)) {
            return;
        }

        $value = mb_strtolower(trim($hostname));
        $value = (string) preg_replace('#^[a-z][a-z0-9+.-]*://#', '', $value);
        $value = explode('/', explode('?', $value, 2)[0], 2)[0];
        $merge = [];

        if (preg_match('/^(.+):(\d{1,5})$/', $value, $matches) === 1) {
            $value = $matches[1];

            if ($this->input('port') === null) {
                $merge['port'] = (int) $matches[2];
            }
        }

        $merge['hostname'] = rtrim($value, '.');

        $this->merge($merge);
    }
}
