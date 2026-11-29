<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Connection;
use PDO;

final class RateLimiter
{
    private const MAX_FAILURES = 5;

    public static function login(string $email, ?string $ipAddress): bool
    {
        $pdo = Connection::pdo();
        $emailCount = $pdo->prepare(
            'SELECT COUNT(*) FROM login_attempts '
            . 'WHERE email = :email AND succeeded = 0 '
            . 'AND attempted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)',
        );
        $emailCount->execute(['email' => strtolower(trim($email))]);

        if ((int) $emailCount->fetchColumn() >= self::MAX_FAILURES) {
            return true;
        }

        $ipBinary = self::packIp($ipAddress);
        if ($ipBinary === null) {
            return false;
        }

        $ipCount = $pdo->prepare(
            'SELECT COUNT(*) FROM login_attempts '
            . 'WHERE ip_address = :ip_address AND succeeded = 0 '
            . 'AND attempted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)',
        );
        $ipCount->bindValue(':ip_address', $ipBinary, PDO::PARAM_LOB);
        $ipCount->execute();

        return (int) $ipCount->fetchColumn() >= self::MAX_FAILURES;
    }

    public static function recordLogin(string $email, ?string $ipAddress, bool $succeeded): void
    {
        $statement = Connection::pdo()->prepare(
            'INSERT INTO login_attempts (email, ip_address, succeeded) '
            . 'VALUES (:email, :ip_address, :succeeded)',
        );
        $ipBinary = self::packIp($ipAddress);
        $statement->bindValue(':email', strtolower(trim($email)));
        $statement->bindValue(':ip_address', $ipBinary, $ipBinary === null ? PDO::PARAM_NULL : PDO::PARAM_LOB);
        $statement->bindValue(':succeeded', $succeeded ? 1 : 0, PDO::PARAM_INT);
        $statement->execute();
    }

    public static function clearLoginFailures(string $email, ?string $ipAddress): void
    {
        $ipBinary = self::packIp($ipAddress);
        if ($ipBinary === null) {
            $statement = Connection::pdo()->prepare(
                'DELETE FROM login_attempts WHERE email = :email AND succeeded = 0',
            );
            $statement->execute(['email' => strtolower(trim($email))]);
            return;
        }

        $statement = Connection::pdo()->prepare(
            'DELETE FROM login_attempts WHERE succeeded = 0 AND (email = :email OR ip_address = :ip_address)',
        );
        $statement->bindValue(':email', strtolower(trim($email)));
        $statement->bindValue(':ip_address', $ipBinary, PDO::PARAM_LOB);
        $statement->execute();
    }

    private static function packIp(?string $ipAddress): ?string
    {
        if ($ipAddress === null || $ipAddress === '') {
            return null;
        }

        $packed = @inet_pton($ipAddress);
        return $packed === false ? null : $packed;
    }
}
