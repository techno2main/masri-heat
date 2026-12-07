<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

trait ShopMoneyValues
{
private static function toCents(string $amount): int
    {
        [$whole, $fraction] = array_pad(explode('.', $amount, 2), 2, '0');
        return ((int) $whole * 100) + (int) str_pad(substr($fraction, 0, 2), 2, '0');
    }

private static function fromCents(int $cents): string { return sprintf('%d.%02d', intdiv($cents, 100), $cents % 100); }

private static function multiplyMoney(string $amount, int $quantity): string { return self::fromCents(self::toCents($amount) * $quantity); }

}
