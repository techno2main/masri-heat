<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Connection;
use App\Http\Request;
use App\Support\Env;
use InvalidArgumentException;
use RuntimeException;

final class Sessions
{
    /**
     * Creates a server-side session and sends its secret only in an HttpOnly cookie.
     *
     * @return array{csrfToken: string, expiresAt: string}
     */
    public static function create(int $memberId, Request $request): array
    {
        if ($memberId < 1) {
            throw new InvalidArgumentException('A valid member ID is required to create a session.');
        }

        if (headers_sent()) {
            throw new RuntimeException('Cannot create a session after response headers were sent.');
        }

        $cookieName = Env::get('SESSION_COOKIE', 'mh_session');
        if ($cookieName === null || preg_match('/\A[A-Za-z0-9_-]+\z/D', $cookieName) !== 1) {
            throw new InvalidArgumentException('SESSION_COOKIE contains an invalid cookie name.');
        }

        $ttlDays = filter_var(
            Env::get('SESSION_TTL_DAYS', '30'),
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 90]],
        );
        if ($ttlDays === false) {
            throw new InvalidArgumentException('SESSION_TTL_DAYS must be between 1 and 90.');
        }

        $appUrl = Env::get('APP_URL', 'http://127.0.0.1:5188');
        $scheme = is_string($appUrl) ? parse_url($appUrl, PHP_URL_SCHEME) : false;
        if (!in_array($scheme, ['http', 'https'], true)) {
            throw new InvalidArgumentException('APP_URL must use HTTP or HTTPS.');
        }

        $sessionToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $sessionToken);
        $csrfToken = bin2hex(random_bytes(32));
        $expiresAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        $expiresAt = $expiresAt->modify('+' . $ttlDays . ' days');
        $expiresAtSql = $expiresAt->format('Y-m-d H:i:s');
        $ipAddress = $request->ip !== null ? @inet_pton($request->ip) : false;
        $ipAddress = $ipAddress === false ? null : $ipAddress;
        $userAgent = preg_replace('/[^\x20-\x7E]/', '', $request->headers['user-agent'] ?? '') ?? '';
        $userAgent = substr($userAgent, 0, 255);

        $statement = Connection::pdo()->prepare(
            'INSERT INTO member_sessions '
            . '(member_id, token_hash, csrf_token, ip_address, user_agent, expires_at) '
            . 'VALUES (:member_id, :token_hash, :csrf_token, :ip_address, :user_agent, :expires_at)',
        );
        $statement->execute([
            'member_id' => $memberId,
            'token_hash' => $tokenHash,
            'csrf_token' => $csrfToken,
            'ip_address' => $ipAddress,
            'user_agent' => $userAgent,
            'expires_at' => $expiresAtSql,
        ]);

        $cookieSent = setcookie($cookieName, $sessionToken, [
            'expires' => $expiresAt->getTimestamp(),
            'path' => '/',
            'secure' => $scheme === 'https',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);

        if (!$cookieSent) {
            throw new RuntimeException('The session cookie could not be sent.');
        }

        return [
            'csrfToken' => $csrfToken,
            'expiresAt' => $expiresAt->format('Y-m-d\TH:i:s\Z'),
        ];
    }

    /**
     * Returns the current valid session, extending its sliding expiration up to 90 days.
     *
     * @return array{id: int, memberId: int, csrfToken: string, expiresAt: string}|null
     */
    public static function current(): ?array
    {
        if (headers_sent()) {
            throw new RuntimeException('Cannot refresh a session after response headers were sent.');
        }

        $cookieName = Env::get('SESSION_COOKIE', 'mh_session');
        if ($cookieName === null || preg_match('/\A[A-Za-z0-9_-]+\z/D', $cookieName) !== 1) {
            throw new InvalidArgumentException('SESSION_COOKIE contains an invalid cookie name.');
        }

        $sessionToken = $_COOKIE[$cookieName] ?? null;
        if (!is_string($sessionToken) || preg_match('/\A[a-f0-9]{64}\z/iD', $sessionToken) !== 1) {
            return null;
        }

        $statement = Connection::pdo()->prepare(
            'SELECT id, member_id, csrf_token, created_at '
            . 'FROM member_sessions '
            . 'WHERE token_hash = :token_hash '
            . 'AND revoked_at IS NULL '
            . 'AND expires_at > UTC_TIMESTAMP() '
            . 'LIMIT 1',
        );
        $statement->execute(['token_hash' => hash('sha256', $sessionToken)]);
        $row = $statement->fetch();

        if (!is_array($row)) {
            return null;
        }

        $ttlDays = filter_var(
            Env::get('SESSION_TTL_DAYS', '30'),
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 90]],
        );
        if ($ttlDays === false) {
            throw new InvalidArgumentException('SESSION_TTL_DAYS must be between 1 and 90.');
        }

        $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        $createdAt = new \DateTimeImmutable((string) $row['created_at'], new \DateTimeZone('UTC'));
        $slidingExpiry = $now->modify('+' . $ttlDays . ' days');
        $absoluteExpiry = $createdAt->modify('+90 days');
        $expiresAt = $slidingExpiry < $absoluteExpiry ? $slidingExpiry : $absoluteExpiry;

        $update = Connection::pdo()->prepare(
            'UPDATE member_sessions '
            . 'SET last_seen_at = UTC_TIMESTAMP(), expires_at = :expires_at '
            . 'WHERE id = :id AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()',
        );
        $update->execute([
            'expires_at' => $expiresAt->format('Y-m-d H:i:s'),
            'id' => (int) $row['id'],
        ]);

        $appUrl = Env::get('APP_URL', 'http://127.0.0.1:5188');
        $scheme = is_string($appUrl) ? parse_url($appUrl, PHP_URL_SCHEME) : false;
        if (!in_array($scheme, ['http', 'https'], true)) {
            throw new InvalidArgumentException('APP_URL must use HTTP or HTTPS.');
        }

        if (!setcookie($cookieName, $sessionToken, [
            'expires' => $expiresAt->getTimestamp(),
            'path' => '/',
            'secure' => $scheme === 'https',
            'httponly' => true,
            'samesite' => 'Lax',
        ])) {
            throw new RuntimeException('The session cookie could not be refreshed.');
        }

        return [
            'id' => (int) $row['id'],
            'memberId' => (int) $row['member_id'],
            'csrfToken' => (string) $row['csrf_token'],
            'expiresAt' => $expiresAt->format('Y-m-d\TH:i:s\Z'),
        ];
    }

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

    public static function clearCookie(): void
    {
        if (headers_sent()) {
            throw new RuntimeException('Cannot clear a session after response headers were sent.');
        }

        $cookieName = Env::get('SESSION_COOKIE', 'mh_session');
        if ($cookieName === null || preg_match('/\A[A-Za-z0-9_-]+\z/D', $cookieName) !== 1) {
            throw new InvalidArgumentException('SESSION_COOKIE contains an invalid cookie name.');
        }

        $appUrl = Env::get('APP_URL', 'http://127.0.0.1:5188');
        $scheme = is_string($appUrl) ? parse_url($appUrl, PHP_URL_SCHEME) : false;
        if (!in_array($scheme, ['http', 'https'], true)) {
            throw new InvalidArgumentException('APP_URL must use HTTP or HTTPS.');
        }

        if (!setcookie($cookieName, '', [
            'expires' => 1,
            'path' => '/',
            'secure' => $scheme === 'https',
            'httponly' => true,
            'samesite' => 'Lax',
        ])) {
            throw new RuntimeException('The session cookie could not be cleared.');
        }
    }
}
