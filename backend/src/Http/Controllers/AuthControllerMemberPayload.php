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

trait AuthControllerMemberPayload
{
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
