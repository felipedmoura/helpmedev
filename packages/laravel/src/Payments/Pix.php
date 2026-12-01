<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

/** Pix "copia e cola" payloads (BR Code, EMV QRCPS-MPM): build a static one, or read any. */
final class Pix
{
    /** Pix account information template: 26 holds the key; 25 inside it is the URL of a dynamic charge. */
    private const NESTED = ['26', '27', '62', '80'];

    /** @throws InvalidPixException When a field cannot be encoded; `error` says which. */
    public static function build(PixPayment $payment): string
    {
        $key = trim($payment->key);
        $name = self::asciiUpper($payment->name, 25);
        $city = self::asciiUpper($payment->city, 15);
        $amount = str_replace(',', '.', trim($payment->amount ?? ''));
        $txid = trim($payment->txid ?? '') ?: '***';
        $message = self::asciiUpper($payment->message ?? '', 40);

        match (true) {
            $key === '' || strlen($key) > 77 => throw new InvalidPixException(PixError::Key),
            $name === '' => throw new InvalidPixException(PixError::Name),
            $city === '' => throw new InvalidPixException(PixError::City),
            $amount !== '' && preg_match('/^\d{1,10}(\.\d{1,2})?$/', $amount) !== 1 => throw new InvalidPixException(PixError::Amount),
            $txid !== '***' && preg_match('/^[A-Za-z0-9]{1,25}$/', $txid) !== 1 => throw new InvalidPixException(PixError::Txid),
            default => null,
        };

        $account = self::tlv('00', 'br.gov.bcb.pix').self::tlv('01', $key).($message !== '' ? self::tlv('02', $message) : '');

        if (strlen($account) > 99) {
            throw new InvalidPixException(PixError::Size);
        }

        $body = self::tlv('00', '01')
            .self::tlv('26', $account)
            .self::tlv('52', '0000')
            .self::tlv('53', '986')
            .($amount !== '' ? self::tlv('54', number_format((float) $amount, 2, '.', '')) : '')
            .self::tlv('58', 'BR')
            .self::tlv('59', $name)
            .self::tlv('60', $city)
            .self::tlv('62', self::tlv('05', $txid))
            .'6304';

        return $body.Crc16::of($body);
    }

    /** Reads a payload; null when it is not a well-formed EMV BR Code. */
    public static function parse(string $code): ?PixInfo
    {
        $text = trim($code);
        $nodes = self::parseTlv($text);

        if ($nodes === null || $nodes === [] || $nodes[0]->id !== '00') {
            return null;
        }

        $nodes = array_map(function (TlvNode $node): TlvNode {
            $nests = in_array($node->id, self::NESTED, true) || ((int) $node->id >= 26 && (int) $node->id <= 51);

            return $nests ? new TlvNode($node->id, $node->value, self::parseTlv($node->value)) : $node;
        }, $nodes);

        $get = fn (string $id): ?TlvNode => array_values(array_filter($nodes, fn (TlvNode $node): bool => $node->id === $id))[0] ?? null;
        $account = array_values(array_filter($nodes, fn (TlvNode $node): bool => $node->id === '26'
            && preg_match('/br\.gov\.bcb\.pix/i', $node->child('00') ?? '') === 1))[0] ?? null;
        $crc = $get('63');
        $position = strrpos($text, '6304');
        $body = $position === false ? '' : substr($text, 0, $position + 4);

        return new PixInfo(
            crcValid: $crc !== null && strtoupper($crc->value) === Crc16::of($body),
            dynamic: ($account?->child('25') ?? '') !== '',
            key: $account?->child('01'),
            url: $account?->child('25'),
            message: $account?->child('02'),
            name: $get('59')?->value,
            city: $get('60')?->value,
            amount: $get('54')?->value,
            currency: $get('53')?->value,
            txid: $get('62')?->child('05'),
            fields: $nodes,
        );
    }

    private static function tlv(string $id, string $value): string
    {
        return $id.str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT).$value;
    }

    /** @return list<TlvNode>|null Null when a length does not add up. */
    private static function parseTlv(string $text): ?array
    {
        $nodes = [];
        $index = 0;
        $total = strlen($text);

        while ($index < $total) {
            $id = substr($text, $index, 2);
            $lengthText = substr($text, $index + 2, 2);

            if (preg_match('/^\d{2}$/', $id) !== 1 || preg_match('/^\d{2}$/', $lengthText) !== 1) {
                return null;
            }

            $length = (int) $lengthText;
            $value = substr($text, $index + 4, $length);

            if (strlen($value) !== $length) {
                return null;
            }

            $nodes[] = new TlvNode($id, $value);
            $index += 4 + $length;
        }

        return $nodes;
    }

    /** Upper-case ASCII only: Latin accents are folded, anything else outside printable ASCII is dropped. */
    private static function asciiUpper(string $value, int $max): string
    {
        $folded = strtr($value, [
            'À' => 'A', 'Á' => 'A', 'Â' => 'A', 'Ã' => 'A', 'Ä' => 'A', 'Å' => 'A', 'Ç' => 'C',
            'È' => 'E', 'É' => 'E', 'Ê' => 'E', 'Ë' => 'E', 'Ì' => 'I', 'Í' => 'I', 'Î' => 'I', 'Ï' => 'I',
            'Ñ' => 'N', 'Ò' => 'O', 'Ó' => 'O', 'Ô' => 'O', 'Õ' => 'O', 'Ö' => 'O',
            'Ù' => 'U', 'Ú' => 'U', 'Û' => 'U', 'Ü' => 'U', 'Ý' => 'Y',
            'à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'å' => 'a', 'ç' => 'c',
            'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i',
            'ñ' => 'n', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o',
            'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'ý' => 'y', 'ÿ' => 'y',
        ]);
        $ascii = preg_replace('/[^\x20-\x7e]/', '', $folded) ?? '';

        return substr(trim(strtoupper($ascii)), 0, $max);
    }
}
