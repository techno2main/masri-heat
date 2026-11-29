<?php

declare(strict_types=1);

namespace App\Auth;

use RuntimeException;

final class Passwords
{
    /** @var array<string, true>|null */
    private static ?array $commonPasswords = null;

    public static function hash(string $password): string
    {
        return password_hash($password, self::algorithm(), self::options());
    }

    public static function verify(string $password, string $hash): bool
    {
        return password_verify($password, $hash);
    }

    public static function needsRehash(string $hash): bool
    {
        return password_needs_rehash($hash, self::algorithm(), self::options());
    }

    public static function isCommon(string $password): bool
    {
        return isset(self::commonPasswords()[self::normalizeForComparison($password)]);
    }

    private static function algorithm(): string
    {
        if (defined('PASSWORD_ARGON2ID') && in_array('argon2id', password_algos(), true)) {
            return PASSWORD_ARGON2ID;
        }

        return PASSWORD_BCRYPT;
    }

    /** @return array<string, true> */
    private static function commonPasswords(): array
    {
        if (self::$commonPasswords !== null) {
            return self::$commonPasswords;
        }

        $path = dirname(__DIR__, 2) . '/resources/common-passwords-top-1000.txt';
        $lines = @file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            throw new RuntimeException('The common-password list is unavailable.');
        }

        $passwords = [];
        $uniqueEntries = [];
        foreach ($lines as $line) {
            $password = trim($line);
            if ($password !== '') {
                $uniqueEntries[$password] = true;
                $passwords[self::normalizeForComparison($password)] = true;
            }
        }

        if (count($lines) !== 1000 || count($uniqueEntries) !== 1000) {
            throw new RuntimeException('The common-password list must contain exactly 1,000 unique entries.');
        }

        self::$commonPasswords = $passwords;
        return self::$commonPasswords;
    }

    private static function normalizeForComparison(string $password): string
    {
        return function_exists('mb_strtolower')
            ? mb_strtolower($password, 'UTF-8')
            : strtolower($password);
    }

    /** @return array<string, int> */
    private static function options(): array
    {
        return self::algorithm() === PASSWORD_BCRYPT ? ['cost' => 12] : [];
    }
}
