<?php

namespace App\Services;

use App\Data\Web\InspectData;
use App\Data\Web\InspectResult;
use App\Events\Web\WebInspected;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Support\Facades\Log;
use UnexpectedValueException;

final class WebInspectService
{
    public function __construct(
        private readonly NetkitClient $netkit,
    ) {}

    /**
     * Inspects the URL live. Results are never cached or stored: certificates and redirects are time-sensitive.
     *
     * @throws NetkitUnavailableException
     */
    public function inspect(InspectData $data): InspectResult
    {
        try {
            $result = InspectResult::fromNetkit($this->netkit->inspectWeb($data));
        } catch (UnexpectedValueException $e) {
            Log::warning('netkit.contract_violation', ['operation' => 'web.inspect', 'reason' => $e->getMessage()]);

            throw new NetkitUnavailableException($e);
        }

        $hops = $result->hops;
        $last = end($hops);

        if ($last === false) {
            throw new NetkitUnavailableException;
        }

        event(new WebInspected(
            hops: count($result->hops),
            finalStatus: $last->status,
            failed: $last->error !== null,
            durationMs: $result->durationMs,
        ));

        return $result;
    }
}
