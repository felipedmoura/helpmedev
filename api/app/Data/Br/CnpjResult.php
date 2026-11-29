<?php

namespace App\Data\Br;

use UnexpectedValueException;

final readonly class CnpjResult
{
    public const string FOUND = 'found';

    public const string NOT_FOUND = 'not_found';

    /**
     * @param list<CnpjActivity> $secondaryActivities
     * @param list<CnpjPartner> $partners
     */
    public function __construct(
        public string $outcome,
        public string $cnpj,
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
        public BrAddress $address,
        public ?string $phone,
        public ?string $email,
        public ?bool $simples,
        public ?bool $mei,
        public array $partners,
        public bool $cached = false,
    ) {}

    public static function notFound(string $cnpj): self
    {
        return new self(self::NOT_FOUND, $cnpj, null, null, null, null, null, null, null, null, null, null, null, [], BrAddress::empty(), null, null, null, null, []);
    }

    /**
     * @param array<array-key, mixed> $payload netkit /v1/br/cnpj body
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        $cnpj = Payload::text($payload, 'cnpj');
        $legalName = Payload::text($payload, 'legal_name');

        if ($cnpj === null || $legalName === null || !is_array($payload['address'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit CNPJ payload.');
        }

        $main = is_array($payload['main_activity'] ?? null) ? CnpjActivity::fromPayload($payload['main_activity']) : null;
        $capital = $payload['share_capital'] ?? null;

        return new self(
            outcome: self::FOUND,
            cnpj: $cnpj,
            legalName: $legalName,
            tradeName: Payload::text($payload, 'trade_name'),
            status: Payload::text($payload, 'status'),
            statusDate: Payload::text($payload, 'status_date'),
            statusReason: Payload::text($payload, 'status_reason'),
            openedOn: Payload::text($payload, 'opened_on'),
            branch: Payload::text($payload, 'branch'),
            legalNature: Payload::text($payload, 'legal_nature'),
            size: Payload::text($payload, 'size'),
            shareCapital: is_int($capital) || is_float($capital) ? (float) $capital : null,
            mainActivity: $main,
            secondaryActivities: array_values(array_filter(array_map(CnpjActivity::fromPayload(...), Payload::objects($payload, 'secondary_activities')))),
            address: BrAddress::fromPayload($payload['address']),
            phone: Payload::text($payload, 'phone'),
            email: Payload::text($payload, 'email'),
            simples: Payload::bool($payload, 'simples'),
            mei: Payload::bool($payload, 'mei'),
            partners: array_values(array_filter(array_map(CnpjPartner::fromPayload(...), Payload::objects($payload, 'partners')))),
        );
    }

    public function asCached(): self
    {
        return new self(
            $this->outcome, $this->cnpj, $this->legalName, $this->tradeName, $this->status, $this->statusDate, $this->statusReason,
            $this->openedOn, $this->branch, $this->legalNature, $this->size, $this->shareCapital, $this->mainActivity,
            $this->secondaryActivities, $this->address, $this->phone, $this->email, $this->simples, $this->mei, $this->partners,
            cached: true,
        );
    }
}
