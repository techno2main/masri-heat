<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use PDO;

trait MembersMemberFavorites
{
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

}
