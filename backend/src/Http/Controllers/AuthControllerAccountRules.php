<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Auth\Passwords;
use App\Auth\RateLimiter;
use App\Auth\Sessions;
use App\Domain\Billing;
use App\Domain\Notifications;
use App\Db\Connection;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use App\Support\Env;
use PDO;
use PDOException;
use Throwable;

trait AuthControllerAccountRules
{
private static function assertStrongPassword(string $password, Request $request, string $errorCode = 'weak_password'): void
    {
        $length = self::textLength($password);

        if ($length < 10 || $length > 128 || Passwords::isCommon($password)) {
            Response::error($errorCode, 'Choose a password between 10 and 128 characters that is not commonly used.', 422, [], $request->requestId);
        }
    }

/** @param array<string, mixed>|false $invitation */
    private static function invitationError(array|false $invitation): ?string
    {
        if (!is_array($invitation) || $invitation['revoked_at'] !== null) {
            return 'invitation_invalid';
        }
        if ($invitation['expires_at'] !== null && strtotime((string) $invitation['expires_at'] . ' UTC') <= time()) {
            return 'invitation_expired';
        }
        if ($invitation['max_uses'] !== null && (int) $invitation['uses_count'] >= (int) $invitation['max_uses']) {
            return 'invitation_invalid';
        }

        return null;
    }

private static function uniqueUsername(PDO $pdo, string $name): string
    {
        $ascii = function_exists('iconv') ? @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name) : $name;
        $ascii = is_string($ascii) ? $ascii : $name;
        $base = strtolower(trim((string) preg_replace('/[^A-Za-z0-9]+/', '-', $ascii), '-'));
        $base = substr($base === '' ? 'member' : $base, 0, 30);
        $candidate = $base;
        $suffix = 2;
        $lookup = $pdo->prepare('SELECT id FROM members WHERE username = :username LIMIT 1');

        while (true) {
            $lookup->execute(['username' => $candidate]);
            if ($lookup->fetchColumn() === false) {
                return $candidate;
            }

            $ending = '-' . $suffix++;
            $candidate = substr($base, 0, 30 - strlen($ending)) . $ending;
        }
    }

}
