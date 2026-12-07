<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Connection;
use App\Http\Request;
use App\Support\Env;
use InvalidArgumentException;
use RuntimeException;

trait SessionsSessionCookie
{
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
