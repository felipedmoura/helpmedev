<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use HelpMeDev\Laravel\Network\Enums\LookupOutcome;

/** Public Receita Federal record of a company, from BrasilAPI. Dates are ISO `Y-m-d` strings as received. */
final readonly class CnpjLookup
{
    /**
     * @param list<CnpjActivity> $secondaryActivities
     * @param list<CnpjPartner> $partners
     */
    public function __construct(
        public LookupOutcome $outcome,
        public string $cnpj,
        public bool $cached,
        public ?string $legalName,
        public ?string $tradeName,
        public ?string $status,
        public ?string $statusDate,
        public ?string $statusReason,
        public ?string $openedOn,
        public ?string $branch,
        public ?string $legalNature,
        public ?string $size,
        public ?float $shareCapital,
        public ?CnpjActivity $mainActivity,
        public array $secondaryActivities,
        public CnpjAddress $address,
        public ?string $phone,
        public ?string $email,
        public ?bool $simples,
        public ?bool $mei,
        public array $partners,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            LookupOutcome::from($data['outcome']),
            (string) $data['cnpj'],
            (bool) $data['cached'],
            $data['legal_name'] ?? null,
            $data['trade_name'] ?? null,
            $data['status'] ?? null,
            $data['status_date'] ?? null,
            $data['status_reason'] ?? null,
            $data['opened_on'] ?? null,
            $data['branch'] ?? null,
            $data['legal_nature'] ?? null,
            $data['size'] ?? null,
            isset($data['share_capital']) ? (float) $data['share_capital'] : null,
            isset($data['main_activity']) ? CnpjActivity::fromArray($data['main_activity']) : null,
            array_map(CnpjActivity::fromArray(...), array_values($data['secondary_activities'] ?? [])),
            CnpjAddress::fromArray($data['address'] ?? []),
            $data['phone'] ?? null,
            $data['email'] ?? null,
            isset($data['simples']) ? (bool) $data['simples'] : null,
            isset($data['mei']) ? (bool) $data['mei'] : null,
            array_map(CnpjPartner::fromArray(...), array_values($data['partners'] ?? [])),
        );
    }

    public function found(): bool
    {
        return $this->outcome === LookupOutcome::Found;
    }
}
