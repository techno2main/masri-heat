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

trait AuthControllerSessionActions
{
public static function login(Request $request, array $parameters = []): never
    {
        $body = self::jsonBody($request);
        $email = self::email($body['email'] ?? null, $request);
        $password = $body['password'] ?? null;
        if (!is_string($password) || $password === '') {
            Response::error('validation_failed', 'Email and password are required.', 422, [], $request->requestId);
        }

        if (RateLimiter::login($email, $request->ip)) {
            header('Retry-After: 900');
            Response::error('too_many_attempts', 'Too many failed login attempts. Try again later.', 429, [], $request->requestId);
        }

        $statement = Connection::pdo()->prepare(
            'SELECT id, password_hash, status FROM members WHERE email = :email LIMIT 1',
        );
        $statement->execute(['email' => $email]);
        $member = $statement->fetch();
        $knownMember = is_array($member);
        $hash = $knownMember ? (string) $member['password_hash'] : self::DUMMY_PASSWORD_HASH;
        $passwordMatches = Passwords::verify($password, $hash);
        RateLimiter::recordLogin($email, $request->ip, $knownMember && $passwordMatches);

        if (!$knownMember || !$passwordMatches) {
            Response::error('invalid_credentials', 'Email or password is incorrect.', 401, [], $request->requestId);
        }

        if ($member['status'] !== 'active') {
            Response::error('account_suspended', 'This account is not available.', 403, [], $request->requestId);
        }

        RateLimiter::clearLoginFailures($email, $request->ip);

        if (Passwords::needsRehash($hash)) {
            $rehash = Connection::pdo()->prepare('UPDATE members SET password_hash = :hash WHERE id = :id');
            $rehash->execute(['hash' => Passwords::hash($password), 'id' => (int) $member['id']]);
        }

        $touch = Connection::pdo()->prepare('UPDATE members SET last_seen_at = UTC_TIMESTAMP() WHERE id = :id');
        $touch->execute(['id' => (int) $member['id']]);
        $session = Sessions::create((int) $member['id'], $request);

        Response::json([
            'data' => [
                'member' => self::memberPayload((int) $member['id']),
                'csrfToken' => $session['csrfToken'],
                'unreadNotifications' => self::unreadNotifications((int) $member['id']),
            ],
        ], 200, $request->requestId);
    }

public static function logout(Request $request, array $parameters = []): never
    {
        $session = Guard::requireSession($request);
        Csrf::assertValid($request, $session);
        Sessions::revoke($session);
        Sessions::clearCookie();

        Response::noContent($request->requestId);
    }

public static function me(Request $request, array $parameters = []): never
    {
        $session = Sessions::current();
        if ($session === null) {
            Response::json([
                'data' => [
                    'authenticated' => false,
                    'user' => null,
                    'member' => null,
                    'csrfToken' => null,
                    'unreadNotifications' => 0,
                ],
            ], 200, $request->requestId);
        }

        $memberId = $session['memberId'];
        $status = Connection::pdo()->prepare('SELECT status FROM members WHERE id = :id LIMIT 1');
        $status->execute(['id' => $memberId]);
        if ($status->fetchColumn() !== 'active') {
            Response::error('account_suspended', 'This account is not available.', 403, [], $request->requestId);
        }
        $member = self::memberPayload($memberId);

        Response::json([
            'data' => [
                'authenticated' => true,
                'user' => $member,
                'member' => $member,
                'csrfToken' => $session['csrfToken'],
                'unreadNotifications' => self::unreadNotifications($memberId),
            ],
        ], 200, $request->requestId);
    }

}
