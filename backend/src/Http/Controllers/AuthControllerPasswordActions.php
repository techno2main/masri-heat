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

trait AuthControllerPasswordActions
{
public static function changePassword(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $session = $context['session'];
        Csrf::assertValid($request, $session);
        $body = self::jsonBody($request);
        $currentPassword = $body['currentPassword'] ?? null;
        $newPassword = $body['newPassword'] ?? null;
        if (!is_string($currentPassword) || !is_string($newPassword)) {
            Response::error('invalid_password', 'The current and new passwords are required.', 422, [], $request->requestId);
        }

        $passwordQuery = Connection::pdo()->prepare('SELECT password_hash FROM members WHERE id = :id');
        $passwordQuery->execute(['id' => (int) $context['member']['id']]);
        $oldHash = $passwordQuery->fetchColumn();
        if (!is_string($oldHash) || !Passwords::verify($currentPassword, $oldHash)) {
            Response::error('invalid_password', 'The current password is incorrect.', 422, [], $request->requestId);
        }
        self::assertStrongPassword($newPassword, $request);

        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $update = $pdo->prepare('UPDATE members SET password_hash = :hash WHERE id = :id');
            $update->execute(['hash' => Passwords::hash($newPassword), 'id' => (int) $context['member']['id']]);
            Sessions::revokeMember((int) $context['member']['id']);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        Sessions::clearCookie();
        Response::noContent($request->requestId);
    }

public static function forgotPassword(Request $request, array $parameters = []): never
    {
        $body = self::jsonBody($request);
        $email = self::email($body['email'] ?? null, $request);
        $token = bin2hex(random_bytes(32));

        $findMember = Connection::pdo()->prepare(
            'SELECT id FROM members WHERE email = :email AND status = \'active\' LIMIT 1',
        );
        $findMember->execute(['email' => $email]);
        $memberId = $findMember->fetchColumn();
        if ($memberId !== false) {
            $insert = Connection::pdo()->prepare(
                'INSERT INTO password_resets (member_id, token_hash, expires_at) '
                . 'VALUES (:member_id, :token_hash, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 MINUTE))',
            );
            $insert->execute(['member_id' => (int) $memberId, 'token_hash' => hash('sha256', $token)]);
            error_log(sprintf('[MASRI HEAT] Password reset token for member %d: %s', (int) $memberId, $token));
        }

        Response::json(['data' => ['accepted' => true]], 202, $request->requestId);
    }

public static function resetPassword(Request $request, array $parameters = []): never
    {
        $body = self::jsonBody($request);
        $token = $body['token'] ?? null;
        $password = $body['password'] ?? null;
        if (!is_string($token) || preg_match('/\A[a-f0-9]{64}\z/iD', $token) !== 1) {
            Response::error('reset_token_invalid', 'This reset token is not valid.', 422, [], $request->requestId);
        }
        if (!is_string($password)) {
            Response::error('weak_password', 'Choose a password between 10 and 128 characters.', 422, [], $request->requestId);
        }
        self::assertStrongPassword($password, $request);

        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $lookup = $pdo->prepare(
                'SELECT id, member_id FROM password_resets '
                . 'WHERE token_hash = :token_hash AND used_at IS NULL '
                . 'AND expires_at > UTC_TIMESTAMP() FOR UPDATE',
            );
            $lookup->execute(['token_hash' => hash('sha256', $token)]);
            $reset = $lookup->fetch();
            if (!is_array($reset)) {
                $pdo->rollBack();
                Response::error('reset_token_invalid', 'This reset token is not valid.', 422, [], $request->requestId);
            }

            $memberId = (int) $reset['member_id'];
            $updateMember = $pdo->prepare('UPDATE members SET password_hash = :hash WHERE id = :id');
            $updateMember->execute(['hash' => Passwords::hash($password), 'id' => $memberId]);
            $useToken = $pdo->prepare('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE id = :id AND used_at IS NULL');
            $useToken->execute(['id' => (int) $reset['id']]);
            Sessions::revokeMember($memberId);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        Sessions::clearCookie();
        Response::noContent($request->requestId);
    }

}
