<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Connection;
use App\Http\Request;
use App\Support\Env;
use InvalidArgumentException;
use RuntimeException;

trait SessionsSessionRevocation
{
    /** @param array{id: int}|array<string, mixed> $session */
    public static function revoke(array $session): void
    {
        $sessionId = filter_var($session['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($sessionId === false) {
            throw new InvalidArgumentException('A valid session ID is required.');
        }

        $statement = Connection::pdo()->prepare(
            'UPDATE member_sessions SET revoked_at = UTC_TIMESTAMP() '
            . 'WHERE id = :id AND revoked_at IS NULL',
        );
        $statement->execute(['id' => $sessionId]);
    }

public static function revokeMember(int $memberId): void
    {
        if ($memberId < 1) {
            throw new InvalidArgumentException('A valid member ID is required.');
        }

        $statement = Connection::pdo()->prepare(
            'UPDATE member_sessions SET revoked_at = UTC_TIMESTAMP() '
            . 'WHERE member_id = :member_id AND revoked_at IS NULL',
        );
        $statement->execute(['member_id' => $memberId]);
    }

}
