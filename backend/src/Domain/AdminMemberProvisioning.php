<?php

declare(strict_types=1);

namespace App\Domain;

use App\Auth\Passwords;
use App\Auth\Sessions;
use App\Db\Connection;
use App\Support\Ulid;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;
use Throwable;

trait AdminMemberProvisioning
{
public static function createMember(string $name, string $email, string $country, int $actorId, string $ip): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $username = self::uniqueUsername($pdo, $name);
            $publicId = Ulid::generate();
            $temporaryPassword = bin2hex(random_bytes(32));
            $insert = $pdo->prepare(
                'INSERT INTO members (public_id, email, password_hash, display_name, username, country, joined_at) '
                . 'VALUES (:public_id, :email, :password_hash, :display_name, :username, :country, UTC_DATE())',
            );
            try {
                $insert->execute([
                    'public_id' => $publicId,
                    'email' => $email,
                    'password_hash' => Passwords::hash($temporaryPassword),
                    'display_name' => $name,
                    'username' => $username,
                    'country' => $country,
                ]);
            } catch (\PDOException $exception) {
                if ($exception->getCode() === '23000') {
                    $pdo->rollBack();
                    return 'email_taken';
                }
                throw $exception;
            }
            $memberId = (int) $pdo->lastInsertId();
            $token = bin2hex(random_bytes(32));
            $reset = $pdo->prepare(
                'INSERT INTO password_resets (member_id, token_hash, expires_at) '
                . 'VALUES (:member_id, :token_hash, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 MINUTE))',
            );
            $reset->execute(['member_id' => $memberId, 'token_hash' => hash('sha256', $token)]);
            self::audit($pdo, $actorId, 'member.create', 'member', $memberId, ['displayName' => $name], $ip);
            $pdo->commit();
            return ['member' => self::memberById($memberId), 'resetToken' => $token];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

private static function uniqueUsername(PDO $pdo, string $name): string
    {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name);
        $base = strtolower((string) $ascii);
        $base = trim((string) preg_replace('/[^a-z0-9]+/', '-', $base), '-');
        if ($base === '') $base = 'member';
        $base = substr($base, 0, 24);
        $lookup = $pdo->prepare('SELECT 1 FROM members WHERE username = :username LIMIT 1');
        for ($suffix = 0; $suffix < 1000; $suffix++) {
            $candidate = $suffix === 0 ? $base : substr($base, 0, 24 - strlen((string) $suffix) - 1) . '-' . $suffix;
            $lookup->execute(['username' => $candidate]);
            if ($lookup->fetchColumn() === false) return $candidate;
        }
        throw new RuntimeException('username_unavailable');
    }

}
