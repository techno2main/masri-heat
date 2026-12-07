<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Connection;
use App\Http\Request;
use App\Support\Env;
use InvalidArgumentException;
use RuntimeException;

trait SessionsSessionCreation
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

}
