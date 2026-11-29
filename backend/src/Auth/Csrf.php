<?php

declare(strict_types=1);

namespace App\Auth;

use App\Http\Request;
use App\Http\Response;

final class Csrf
{
    /** @param array{csrfToken: string}|array<string, mixed> $session */
    public static function assertValid(Request $request, array $session): void
    {
        $provided = $request->headers['x-csrf-token'] ?? '';
        $expected = $session['csrfToken'] ?? $session['csrf_token'] ?? '';

        if (
            !is_string($provided)
            || !is_string($expected)
            || preg_match('/\A[a-f0-9]{64}\z/iD', $provided) !== 1
            || !hash_equals($expected, $provided)
        ) {
            Response::error('csrf_invalid', 'A valid CSRF token is required.', 403, [], $request->requestId);
        }
    }
}
