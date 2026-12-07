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

final class AuthController
{
    private const DUMMY_PASSWORD_HASH = '$2y$12$bWAGP2BVbiXXjYc45aqi8uTIn7qMwu5jWfxjt2NScjyFohUs..S0S';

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

    /** @return array<string, mixed> */
    private static function jsonBody(Request $request): array
    {
        if ($request->jsonError !== null) {
            Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        }
        if (!is_array($request->json)) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }

        return $request->json;
    }

    private static function email(mixed $value, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid email address is required.', 422, [], $request->requestId);
        }

        $email = strtolower(trim($value));
        if (strlen($email) > 190 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            Response::error('validation_failed', 'A valid email address is required.', 422, [], $request->requestId);
        }

        return $email;
    }

    private static function invitationCode(mixed $value, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('invitation_invalid', 'This invitation code is not valid.', 422, [], $request->requestId);
        }

        $code = strtoupper(trim($value));
        if ($code === '' || strlen($code) > 32 || preg_match('/\A[A-Z0-9-]+\z/D', $code) !== 1) {
            Response::error('invitation_invalid', 'This invitation code is not valid.', 422, [], $request->requestId);
        }

        return $code;
    }

    private static function boundedText(mixed $value, string $field, int $min, int $max, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }

        $value = trim($value);
        $length = self::textLength($value);
        if ($length < $min || $length > $max || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' length is invalid.', 422, [], $request->requestId);
        }

        return $value;
    }

    private static function assertStrongPassword(string $password, Request $request, string $errorCode = 'weak_password'): void
    {
        $length = self::textLength($password);

        if ($length < 10 || $length > 128 || Passwords::isCommon($password)) {
            Response::error($errorCode, 'Choose a password between 10 and 128 characters that is not commonly used.', 422, [], $request->requestId);
        }
    }

    private static function textLength(string $value): int
    {
        if (function_exists('mb_strlen')) {
            return mb_strlen($value, 'UTF-8');
        }

        $count = preg_match_all('/./us', $value);
        return $count === false ? strlen($value) : $count;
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

    /** @return array<string, mixed> */
    private static function memberPayload(int $memberId): array
    {
        Billing::syncRole($memberId);
        $statement = Connection::pdo()->prepare(
            'SELECT id, public_id, display_name, username, gender, bio, country, role, hue, '
            . 'avatar_url, cover_url, joined_at, is_official FROM members WHERE id = :id LIMIT 1',
        );
        $statement->execute(['id' => $memberId]);
        $member = $statement->fetch();
        if (!is_array($member)) {
            throw new PDOException('The authenticated member no longer exists.');
        }

        $badges = Connection::pdo()->prepare(
            'SELECT b.code FROM badges b '
            . 'INNER JOIN member_badges mb ON mb.badge_id = b.id '
            . 'WHERE mb.member_id = :member_id ORDER BY b.sort_order, b.code',
        );
        $badges->execute(['member_id' => $memberId]);
        $postCount = Connection::pdo()->prepare(
            "SELECT COUNT(*) FROM posts WHERE author_id = :author_id AND status = 'published'",
        );
        $postCount->execute(['author_id' => $memberId]);

        $payload = [
            'id' => (string) $member['public_id'],
            'displayName' => (string) $member['display_name'],
            'username' => (string) $member['username'],
            'bio' => (string) $member['bio'],
            'country' => (string) $member['country'],
            'joinedAt' => (string) $member['joined_at'],
            'role' => (string) $member['role'],
            'badges' => array_map('strval', $badges->fetchAll(PDO::FETCH_COLUMN)),
            'avatar' => $member['avatar_url'] ?? null,
            'cover' => (string) $member['cover_url'],
            'hue' => (int) $member['hue'],
            'postsCount' => (int) $postCount->fetchColumn(),
            'official' => (bool) $member['is_official'],
        ];
        if ($member['gender'] !== null) {
            $payload['gender'] = (string) $member['gender'];
        }

        return $payload;
    }

    private static function unreadNotifications(int $memberId): int
    {
        $statement = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM notifications WHERE member_id = :member_id AND read_at IS NULL',
        );
        $statement->execute(['member_id' => $memberId]);
        return (int) $statement->fetchColumn();
    }
}
