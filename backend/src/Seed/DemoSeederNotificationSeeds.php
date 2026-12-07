<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederNotificationSeeds
{
    /** @param list<array<string, mixed>> $items */
    private function seedNotifications(array $items): int
    {
        $statement = $this->pdo->prepare(
            'INSERT INTO notifications (public_id, member_id, kind, message, link, created_at) '
            . 'VALUES (:public_id, :member_id, :kind, :message, :link, :created_at) '
            . 'ON DUPLICATE KEY UPDATE member_id = VALUES(member_id), kind = VALUES(kind), message = VALUES(message), '
            . 'link = VALUES(link), created_at = VALUES(created_at)',
        );
        foreach ($items as $item) {
            $statement->execute([
                'public_id' => $this->demoId($this->text($item, 'id')),
                'member_id' => $this->memberIds['pamela'],
                'kind' => $this->text($item, 'kind'),
                'message' => $this->text($item, 'text'),
                'link' => $this->text($item, 'link'),
                'created_at' => $this->dateTime($item, 'createdAt'),
            ]);
        }
        return count($items);
    }

}
