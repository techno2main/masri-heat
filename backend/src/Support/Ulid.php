<?php

declare(strict_types=1);

namespace App\Support;

final class Ulid
{
    private const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

    public static function generate(): string
    {
        $milliseconds = (int) floor(microtime(true) * 1000);
        $timestamp = '';
        for ($index = 5; $index >= 0; $index--) {
            $timestamp[$index] = chr($milliseconds & 0xff);
            $milliseconds = intdiv($milliseconds, 256);
        }

        $bits = '00';
        foreach (str_split($timestamp . random_bytes(10)) as $byte) {
            $bits .= str_pad(decbin(ord($byte)), 8, '0', STR_PAD_LEFT);
        }

        $ulid = '';
        for ($offset = 0; $offset < 130; $offset += 5) {
            $ulid .= self::ALPHABET[bindec(substr($bits, $offset, 5))];
        }

        return $ulid;
    }
}
