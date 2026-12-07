<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use PDO;

trait MembersMemberDirectory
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

}
