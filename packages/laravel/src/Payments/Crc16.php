<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

/** CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF), as required by the Pix BR Code. */
final class Crc16
{
    public static function of(string $text): string
    {
        $crc = 0xFFFF;

        foreach (str_split($text) as $char) {
            $crc ^= ord($char) << 8;

            for ($bit = 0; $bit < 8; $bit++) {
                $crc = ($crc & 0x8000) !== 0 ? (($crc << 1) ^ 0x1021) & 0xFFFF : ($crc << 1) & 0xFFFF;
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }
}
