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

trait AuthControllerRegistrationActions
{
public static function verifyInvitation(Request $request, array $parameters = []): never
    {
        $body = self::jsonBody($request);
        $code = self::invitationCode($body['code'] ?? null, $request);
        $statement = Connection::pdo()->prepare(
            'SELECT id, recipient_email, max_uses, uses_count, expires_at, revoked_at '
            . 'FROM invitations WHERE UPPER(code) = :code LIMIT 1',
        );
        $statement->execute(['code' => $code]);
        $invitation = $statement->fetch();

        if (!is_array($invitation) || $invitation['revoked_at'] !== null) {
            Response::error('invitation_invalid', 'This invitation code is not valid.', 422, [], $request->requestId);
        }

        if ($invitation['expires_at'] !== null && strtotime((string) $invitation['expires_at'] . ' UTC') <= time()) {
            Response::error('invitation_expired', 'This invitation code has expired.', 422, [], $request->requestId);
        }

        if ($invitation['max_uses'] !== null && (int) $invitation['uses_count'] >= (int) $invitation['max_uses']) {
            Response::error('invitation_invalid', 'This invitation code has no uses remaining.', 422, [], $request->requestId);
        }

        $remainingUses = $invitation['max_uses'] === null
            ? null
            : max(0, (int) $invitation['max_uses'] - (int) $invitation['uses_count']);

        Response::json(['data' => ['valid' => true, 'remainingUses' => $remainingUses, 'recipientEmail' => $invitation['recipient_email'] === null ? null : (string) $invitation['recipient_email']]], 200, $request->requestId);
    }

public static function register(Request $request, array $parameters = []): never
    {
        $body = self::jsonBody($request);
        $code = self::invitationCode($body['code'] ?? null, $request);
        $name = self::boundedText($body['name'] ?? null, 'name', 1, 50, $request);
        $email = self::email($body['email'] ?? null, $request);
        $country = self::boundedText($body['country'] ?? null, 'country', 1, 60, $request);
        $password = $body['password'] ?? null;
        if (!is_string($password)) {
            Response::error('weak_password', 'Choose a password between 10 and 128 characters.', 422, [], $request->requestId);
        }
        self::assertStrongPassword($password, $request);

        $pdo = Connection::pdo();
        $passwordHash = Passwords::hash($password);
        $pdo->beginTransaction();

        try {
            $findInvitation = $pdo->prepare(
                'SELECT id, recipient_email, max_uses, uses_count, expires_at, revoked_at '
                . 'FROM invitations WHERE UPPER(code) = :code FOR UPDATE',
            );
            $findInvitation->execute(['code' => $code]);
            $invitation = $findInvitation->fetch();

            $invitationError = self::invitationError($invitation);
            if ($invitationError !== null) {
                $pdo->rollBack();
                Response::error($invitationError, 'This invitation code is not valid.', 422, [], $request->requestId);
            }

            if ($invitation['recipient_email'] !== null && !hash_equals(strtolower((string) $invitation['recipient_email']), strtolower($email))) {
                $pdo->rollBack();
                Response::error('invitation_recipient_mismatch', 'This invitation was issued to a different email address.', 422, [], $request->requestId);
            }

            $emailCheck = $pdo->prepare('SELECT id FROM members WHERE email = :email LIMIT 1');
            $emailCheck->execute(['email' => $email]);
            if ($emailCheck->fetchColumn() !== false) {
                $pdo->rollBack();
                Response::error('email_taken', 'An account already uses this email address.', 409, [], $request->requestId);
            }

            $username = self::uniqueUsername($pdo, $name);
            $publicId = bin2hex(random_bytes(8));
            $insertMember = $pdo->prepare(
                'INSERT INTO members '
                . '(public_id, email, password_hash, display_name, username, country, joined_at) '
                . 'VALUES (:public_id, :email, :password_hash, :display_name, :username, :country, :joined_at)',
            );
            $insertMember->execute([
                'public_id' => $publicId,
                'email' => $email,
                'password_hash' => $passwordHash,
                'display_name' => $name,
                'username' => $username,
                'country' => $country,
                'joined_at' => gmdate('Y-m-d'),
            ]);
            $memberId = (int) $pdo->lastInsertId();

            $use = $pdo->prepare('INSERT INTO invitation_uses (invitation_id, member_id) VALUES (:invitation_id, :member_id)');
            $use->execute(['invitation_id' => (int) $invitation['id'], 'member_id' => $memberId]);
            $increment = $pdo->prepare('UPDATE invitations SET uses_count = uses_count + 1 WHERE id = :id');
            $increment->execute(['id' => (int) $invitation['id']]);
            $pdo->commit();
        } catch (PDOException $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            if ($exception->getCode() === '23000') {
                $emailCheck = $pdo->prepare('SELECT id FROM members WHERE email = :email LIMIT 1');
                $emailCheck->execute(['email' => $email]);
                $code = $emailCheck->fetchColumn() !== false ? 'email_taken' : 'username_taken';
                Response::error($code, 'The email address or username is already in use.', 409, [], $request->requestId);
            }

            throw $exception;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        try {
            Notifications::memberRegistered($memberId, $name);
        } catch (Throwable $exception) {
            error_log('Unable to notify staff about a new invited member: ' . $exception->getMessage());
        }

        $session = Sessions::create($memberId, $request);
        RateLimiter::recordLogin($email, $request->ip, true);
        RateLimiter::clearLoginFailures($email, $request->ip);

        Response::json([
            'data' => [
                'member' => self::memberPayload($memberId),
                'csrfToken' => $session['csrfToken'],
            ],
        ], 201, $request->requestId);
    }

}
