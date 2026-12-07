<?php

declare(strict_types=1);

namespace App\Domain;

use App\Auth\Passwords;
use App\Auth\Sessions;
use App\Db\Connection;
use App\Support\Ulid;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;
use Throwable;

trait AdminMemberDirectory
{
public static function members(?string $status, string $search, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if ($status !== null) {
            $where[] = 'm.status = :status';
            $params['status'] = $status;
        }
        if ($search !== '') {
            $where[] = '(m.display_name LIKE :name OR m.username LIKE :username OR m.country LIKE :country)';
            $like = '%' . $search . '%';
            $params += ['name' => $like, 'username' => $like, 'country' => $like];
        }
        $filter = $where === [] ? '1=1' : implode(' AND ', $where);
        $count = Connection::pdo()->prepare('SELECT COUNT(*) FROM members m WHERE ' . $filter);
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        $query = Connection::pdo()->prepare(
            'SELECT m.id, m.public_id, m.display_name, m.username, m.gender, m.bio, m.country, m.role, m.status, '
            . 'm.hue, m.joined_at, m.is_official, m.avatar_url, m.cover_url, '
            . 'EXISTS(SELECT 1 FROM member_premium_overrides mpo WHERE mpo.member_id = m.id) AS premium_override, '
            . self::PREMIUM_DETAILS
            . '(SELECT GROUP_CONCAT(b.code ORDER BY b.sort_order, b.code SEPARATOR ",") FROM member_badges mb '
            . 'INNER JOIN badges b ON b.id = mb.badge_id WHERE mb.member_id = m.id) AS badge_codes, '
            . '(SELECT COUNT(*) FROM posts p WHERE p.author_id = m.id AND p.status = "published") AS posts_count '
            . "FROM members m WHERE " . $filter . " ORDER BY CASE m.role WHEN 'ellene' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.is_official DESC, m.display_name, m.id "
            . 'LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        return ['members' => array_map(self::memberDto(...), $query->fetchAll()), 'total' => $total];
    }

private static function memberDto(array $row): array
    {
        $badges = $row['badge_codes'] ?? null;
        $cover = (string) ($row['cover_url'] ?? '');
        return ['id' => (string) $row['public_id'], 'displayName' => (string) $row['display_name'], 'username' => (string) $row['username'], 'gender' => $row['gender'] === null ? null : (string) $row['gender'], 'bio' => (string) $row['bio'], 'country' => (string) $row['country'], 'joinedAt' => (string) $row['joined_at'], 'role' => (string) $row['role'], 'status' => (string) $row['status'], 'badges' => is_string($badges) && $badges !== '' ? explode(',', $badges) : [], 'avatar' => $row['avatar_url'], 'cover' => str_starts_with($cover, '/api/v1/media/') ? $cover : '/demo/temple-hero.jpg', 'hue' => (int) $row['hue'], 'postsCount' => (int) $row['posts_count'], 'official' => (bool) $row['is_official'], 'premiumOverride' => (bool) ($row['premium_override'] ?? false), 'premiumSubscription' => $row['paid_until'] !== null, 'premiumUntil' => $row['paid_until'] === null ? null : str_replace(' ', 'T', $row['paid_until']) . 'Z', 'legacyPremium' => (bool) $row['legacy_premium']];
    }

private static function memberById(int $id): array
    {
        $query = Connection::pdo()->prepare(
            'SELECT m.id, m.public_id, m.display_name, m.username, m.gender, m.bio, m.country, m.role, m.status, '
            . 'm.hue, m.joined_at, m.is_official, m.avatar_url, m.cover_url, '
            . 'EXISTS(SELECT 1 FROM member_premium_overrides mpo WHERE mpo.member_id = m.id) AS premium_override, '
            . self::PREMIUM_DETAILS
            . '(SELECT GROUP_CONCAT(b.code ORDER BY b.sort_order, b.code SEPARATOR ",") FROM member_badges mb '
            . 'INNER JOIN badges b ON b.id = mb.badge_id WHERE mb.member_id = m.id) AS badge_codes, '
            . '(SELECT COUNT(*) FROM posts p WHERE p.author_id = m.id AND p.status = "published") AS posts_count '
            . 'FROM members m WHERE m.id = :id',
        );
        $query->execute(['id' => $id]);
        return self::memberDto($query->fetch());
    }

}
