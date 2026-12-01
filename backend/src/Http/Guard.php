<?php

declare(strict_types=1);

namespace App\Http;

use App\Auth\Sessions;
use App\Db\Connection;

final class Guard
{
    /** @return array{id: int, memberId: int, csrfToken: string, expiresAt: string} */
    public static function requireSession(Request $request): array
    {
        $session = Sessions::current();
        if ($session === null) {
            Response::error('unauthenticated', 'Please sign in to continue.', 401, [], $request->requestId);
        }

        return $session;
    }

    /** @return array<string, mixed> */
    public static function requireActiveMember(Request $request): array
    {
        $session = self::requireSession($request);
        $statement = Connection::pdo()->prepare(
            'SELECT id, public_id, email, display_name, username, gender, bio, country, locale, '
            . 'role, status, is_official, hue, avatar_url, cover_url, joined_at '
            . 'FROM members WHERE id = :id LIMIT 1',
        );
        $statement->execute(['id' => $session['memberId']]);
        $member = $statement->fetch();

        if (!is_array($member) || $member['status'] !== 'active') {
            Response::error('account_suspended', 'This account is not available.', 403, [], $request->requestId);
        }

        return ['session' => $session, 'member' => $member];
    }

    /** @param list<string> $roles
     *  @return array{session: array<string, mixed>, member: array<string, mixed>}
     */
    public static function requireRole(Request $request, array $roles): array
    {
        $context = self::requireActiveMember($request);
        if (!in_array($context['member']['role'], $roles, true)) {
            Response::error('forbidden', 'You do not have permission to access this resource.', 403, [], $request->requestId);
        }

        return $context;
    }
}
