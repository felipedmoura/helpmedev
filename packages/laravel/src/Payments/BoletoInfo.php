<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

use DateTimeImmutable;

final readonly class BoletoInfo
{
    /**
     * @param BoletoKind $kind Bank boleto (47 digits) or utility/tax slip (48 digits).
     * @param string|null $bank Three-digit bank code of a bank boleto.
     * @param int|null $cents Face value in cents, when the boleto carries one.
     * @param DateTimeImmutable|null $dueDate Due date of a bank boleto, when it has one.
     * @param string $barcode The barcode the typeable line encodes.
     */
    public function __construct(
        public BoletoKind $kind,
        public ?string $bank,
        public ?int $cents,
        public ?DateTimeImmutable $dueDate,
        public string $barcode,
    ) {}
}
