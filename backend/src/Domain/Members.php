<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use PDO;

final class Members
{
    /**
     * Returns the active member directory with badges and published post counts.
     *
     * @return array{members: list<array<string, mixed>>, total: int}
     */
    public static function search(string $query, int $page, int $perPage, int $viewerId): array
    {
        $where = "m.status = 'active'";
        $parameters = [];
        if ($query !== '') {
            $where .= ' AND (m.display_name LIKE :display_name OR m.username LIKE :username OR m.country LIKE :country)';
            $search = '%' . $query . '%';
            $parameters = [
                'display_name' => $search,
                'username' => $search,
                'country' => $search,
            ];
        }

        $count = Connection::pdo()->prepare('SELECT COUNT(*) FROM members m WHERE ' . $where);
        $count->execute($parameters);
        $total = (int) $count->fetchColumn();

        $sql = self::selectMemberDto($viewerId) . ' WHERE ' . $where
            . " ORDER BY CASE m.role WHEN 'ellene' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.is_official DESC, m.display_name ASC, m.id ASC"
            . ' LIMIT :limit OFFSET :offset';
        $statement = Connection::pdo()->prepare($sql);
        $statement->bindValue(':viewer_id', $viewerId, PDO::PARAM_INT);
        foreach ($parameters as $name => $value) {
            $statement->bindValue(':' . $name, $value, PDO::PARAM_STR);
        }
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();

        return [
            'members' => array_map([self::class, 'toDto'], $statement->fetchAll()),
            'total' => $total,
        ];
    }

    public static function setFavorite(int $memberId, string $targetPublicId, bool $favorite): ?int
    {
        $pdo = Connection::pdo();
        $target = $pdo->prepare(
            "SELECT id FROM members WHERE public_id = :public_id AND status = 'active' LIMIT 1",
        );
        $target->execute(['public_id' => $targetPublicId]);
        $targetId = $target->fetchColumn();
        if ($targetId === false) {
            return null;
        }

        $targetId = (int) $targetId;
        if ($targetId === $memberId) {
            return -1;
        }

        if ($favorite) {
            $statement = $pdo->prepare(
                'INSERT IGNORE INTO member_favorites (member_id, favorite_member_id) '
                . 'VALUES (:member_id, :favorite_member_id)',
            );
            $statement->execute(['member_id' => $memberId, 'favorite_member_id' => $targetId]);
        } else {
            $statement = $pdo->prepare(
                'DELETE FROM member_favorites WHERE member_id = :member_id AND favorite_member_id = :favorite_member_id',
            );
            $statement->execute(['member_id' => $memberId, 'favorite_member_id' => $targetId]);
        }

        return $targetId;
    }

    /** Finds an active member by public ID first, then by username. */
    public static function find(string $identifier): ?array
    {
        $statement = Connection::pdo()->prepare(
            self::selectMemberDto()
            . " WHERE m.status = 'active' AND (m.public_id = :public_id OR m.username = :username)"
            . ' ORDER BY (m.public_id = :public_id_rank) DESC LIMIT 1',
        );
        $statement->execute([
            'public_id' => $identifier,
            'username' => $identifier,
            'public_id_rank' => $identifier,
        ]);
        $row = $statement->fetch();

        return is_array($row) ? self::toDto($row) : null;
    }

    public static function usernameTaken(string $username, int $exceptMemberId): bool
    {
        $statement = Connection::pdo()->prepare(
            'SELECT 1 FROM members WHERE username = :username AND id <> :member_id LIMIT 1',
        );
        $statement->execute([
            'username' => $username,
            'member_id' => $exceptMemberId,
        ]);

        return $statement->fetchColumn() !== false;
    }

    public static function mediaPublicId(string $publicId, int $ownerId): ?string
    {
        $statement = Connection::pdo()->prepare(
            'SELECT public_id FROM media_assets WHERE public_id = :public_id AND owner_id = :owner LIMIT 1',
        );
        $statement->execute(['public_id' => $publicId, 'owner' => $ownerId]);
        $value = $statement->fetchColumn();

        return is_string($value) ? $value : null;
    }

    /** @param array<string, string> $changes Database columns are selected by MemberController only. */
    public static function update(int $memberId, array $changes): void
    {
        $allowedColumns = ['display_name', 'username', 'bio', 'cover_url', 'avatar_url', 'country', 'locale'];
        $assignments = [];
        foreach ($changes as $column => $_value) {
            if (!in_array($column, $allowedColumns, true)) {
                throw new \InvalidArgumentException('Unsupported member profile field.');
            }
            $assignments[] = $column . ' = :' . $column;
        }
        if ($assignments === []) {
            return;
        }

        $changes['member_id'] = (string) $memberId;
        $statement = Connection::pdo()->prepare(
            'UPDATE members SET ' . implode(', ', $assignments) . ' WHERE id = :member_id AND status = \'active\'',
        );
        $statement->execute($changes);
    }

    private static function selectMemberDto(?int $viewerId = null): string
    {
        return 'SELECT m.public_id, m.display_name, m.username, m.gender, m.bio, m.country, m.role, '
            . 'm.avatar_url, m.hue, m.joined_at, m.is_official, '
            . ($viewerId === null
                ? '0 AS is_favorite, '
                : 'EXISTS(SELECT 1 FROM member_favorites mf WHERE mf.member_id = :viewer_id AND mf.favorite_member_id = m.id) AS is_favorite, ')
            . '(SELECT GROUP_CONCAT(b.code ORDER BY b.sort_order, b.code SEPARATOR \',\') '
            . 'FROM member_badges mb INNER JOIN badges b ON b.id = mb.badge_id '
            . 'WHERE mb.member_id = m.id) AS badge_codes, '
            . '(SELECT COUNT(*) FROM posts p WHERE p.author_id = m.id AND p.status = \'published\') AS posts_count, '
            . 'cover_media.public_id AS cover_media_public_id, m.cover_url '
            . 'FROM members m LEFT JOIN media_assets cover_media ON '
            . '(m.cover_url LIKE \'/api/v1/media/%\' AND cover_media.public_id = SUBSTRING(m.cover_url, 15)) '
            . 'OR (m.cover_url LIKE \'/demo/%\' AND cover_media.storage_path = CONCAT(\'demo/\', SUBSTRING(m.cover_url, 7)))';
    }

    /** @param array<string, mixed> $row
     *  @return array<string, mixed>
     */
    private static function toDto(array $row): array
    {
        $badges = $row['badge_codes'] ?? null;
        $coverMediaId = $row['cover_media_public_id'] ?? null;
        $legacyCover = $row['cover_url'] ?? '';
        $cover = is_string($coverMediaId) && $coverMediaId !== ''
            ? '/api/v1/media/' . $coverMediaId
            : (is_string($legacyCover) && preg_match('/\A\/demo\/[a-z0-9-]+\.jpg\z/iD', $legacyCover) === 1
                ? $legacyCover
                : '/demo/temple-hero.jpg');

        $member = [
            'id' => (string) $row['public_id'],
            'displayName' => (string) $row['display_name'],
            'username' => (string) $row['username'],
            'bio' => (string) $row['bio'],
            'country' => (string) $row['country'],
            'joinedAt' => (string) $row['joined_at'],
            'role' => (string) $row['role'],
            'badges' => is_string($badges) && $badges !== '' ? explode(',', $badges) : [],
            'cover' => $cover,
            'avatar' => $row['avatar_url'],
            'hue' => (int) $row['hue'],
            'postsCount' => (int) $row['posts_count'],
            'official' => (bool) $row['is_official'],
            'isFavorite' => (bool) ($row['is_favorite'] ?? false),
        ];
        if ($row['gender'] !== null) {
            $member['gender'] = (string) $row['gender'];
        }

        return $member;
    }
}
