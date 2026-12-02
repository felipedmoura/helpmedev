<?php

namespace App\Services;

use App\Data\Tls\CheckData;
use App\Data\Tls\CheckResult;
use App\Events\Tls\TlsChecked;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Support\Facades\Log;
use UnexpectedValueException;

final class TlsCheckService
{
    public function __construct(
        private readonly NetkitClient $netkit,
    ) {}

    /**
     * Checks the host live. Results are never cached or stored: certificates and protocol support are time-sensitive.
     *
     * @throws NetkitUnavailableException
     */
    public function check(CheckData $data): CheckResult
    {
        try {
            $result = CheckResult::fromNetkit($this->netkit->checkTls($data));
        } catch (UnexpectedValueException $e) {
            Log::warning('netkit.contract_violation', ['operation' => 'tls.check', 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }

        event(new TlsChecked(
            failed: $result->error !== null,
            trusted: $result->trust?->trusted,
            durationMs: $result->durationMs,
        ));

        return $result;
    }
}
