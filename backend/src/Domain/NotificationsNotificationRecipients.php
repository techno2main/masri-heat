<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait NotificationsNotificationRecipients
{
    /** @return array{recipient_id: int, recipient_name: string, actor_name: string}|null */
    private static function postActorContext(int $postId, int $actorId): ?array
    {
        $statement = Connection::pdo()->prepare(
            "SELECT recipient.id AS recipient_id, recipient.display_name AS recipient_name, actor.display_name AS actor_name "
            . 'FROM posts p INNER JOIN members recipient ON recipient.id = p.author_id '
            . "INNER JOIN members actor ON actor.id = :actor_id AND actor.status = 'active' WHERE p.id = :post_id LIMIT 1",
        );
        $statement->execute(['actor_id' => $actorId, 'post_id' => $postId]);
        $row = $statement->fetch();
        return is_array($row) ? [
            'recipient_id' => (int) $row['recipient_id'],
            'recipient_name' => (string) $row['recipient_name'],
            'actor_name' => (string) $row['actor_name'],
        ] : null;
    }

/** @return list<int> */
    private static function activeMemberIds(): array
    {
        $statement = Connection::pdo()->query("SELECT id FROM members WHERE status = 'active' ORDER BY id");
        return array_map('intval', $statement->fetchAll(PDO::FETCH_COLUMN));
    }

/** @return list<int> */
    private static function premiumMemberIds(): array
    {
        $statement = Connection::pdo()->query(
            "SELECT id FROM members WHERE status = 'active' AND role = 'premium' ORDER BY id",
        );
        return array_map('intval', $statement->fetchAll(PDO::FETCH_COLUMN));
    }

private static function actorName(int $actorId): ?string
    {
        $statement = Connection::pdo()->prepare(
            "SELECT display_name FROM members WHERE id = :id AND status = 'active' LIMIT 1",
        );
        $statement->execute(['id' => $actorId]);
        $name = $statement->fetchColumn();
        return is_string($name) ? $name : null;
    }

private static function validatePayload(
        int $actorId,
        string $kind,
        string $message,
        string $link,
        ?string $subjectType,
        ?int $subjectId,
    ): void {
        $messageLength = function_exists('mb_strlen') ? mb_strlen($message, 'UTF-8') : strlen($message);
        if ($actorId < 1 || !in_array($kind, self::KINDS, true) || $messageLength < 1 || $messageLength > 255) {
            throw new \InvalidArgumentException('The notification payload is invalid.');
        }
        if (
            strlen($link) > 64
            || !str_starts_with($link, '/')
            || str_starts_with($link, '//')
            || preg_match('/[\x00-\x20\x7F]/', $link) === 1
        ) {
            throw new \InvalidArgumentException('The notification link must be an internal path.');
        }
        if (
            ($subjectType !== null && (strlen($subjectType) > 24 || preg_match('/\A[a-z_]+\z/D', $subjectType) !== 1))
            || ($subjectId !== null && $subjectId < 1)
        ) {
            throw new \InvalidArgumentException('The notification subject is invalid.');
        }
    }

}
