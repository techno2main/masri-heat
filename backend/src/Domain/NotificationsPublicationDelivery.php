<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait NotificationsPublicationDelivery
{
    /** Notifies all active members when an announcement is published. */
    public static function announcementPublished(int $announcementId, int $actorId): array
    {
        $pdo = Connection::pdo();
        $statement = $pdo->prepare(
            "SELECT title FROM announcements WHERE id = :id AND author_id = :actor_id AND status = 'published' LIMIT 1",
        );
        $statement->execute(['id' => $announcementId, 'actor_id' => $actorId]);
        $title = $statement->fetchColumn();
        $actorName = self::actorName($actorId);
        if (!is_string($title) || $actorName === null) {
            return [];
        }
        return self::pushMany(
            self::activeMemberIds(),
            $actorId,
            'announcement',
            $actorName . ' published a new announcement: ' . $title,
            '/ellene',
            'announcement',
            $announcementId,
        );
    }

/** Notifies active Premium members when Premium content is published. */
    public static function premiumPublished(int $itemId, int $actorId): array
    {
        $pdo = Connection::pdo();
        $statement = $pdo->prepare(
            "SELECT title FROM premium_items WHERE id = :id AND status = 'published' LIMIT 1",
        );
        $statement->execute(['id' => $itemId]);
        $title = $statement->fetchColumn();
        $actorName = self::actorName($actorId);
        if (!is_string($title) || $actorName === null) {
            return [];
        }
        return self::pushMany(
            self::premiumMemberIds(),
            $actorId,
            'premium',
            $actorName . ' published new Premium content: ' . $title,
            '/ellene',
            'premium_item',
            $itemId,
        );
    }

/** Notifies all active members when an event is created. */
    public static function eventCreated(int $eventId, int $actorId): array
    {
        $pdo = Connection::pdo();
        $statement = $pdo->prepare(
            'SELECT title FROM events WHERE id = :id AND created_by = :actor_id LIMIT 1',
        );
        $statement->execute(['id' => $eventId, 'actor_id' => $actorId]);
        $title = $statement->fetchColumn();
        $actorName = self::actorName($actorId);
        if (!is_string($title) || $actorName === null) {
            return [];
        }
        return self::pushMany(
            self::activeMemberIds(),
            $actorId,
            'event',
            $actorName . ' created a new event: ' . $title,
            '/events',
            'event',
            $eventId,
        );
    }

/** Notifies only active staff when an invited account is created. */
    public static function memberRegistered(int $memberId, string $displayName): array
    {
        $pdo = Connection::pdo();
        $staff = $pdo->query("SELECT id FROM members WHERE status = 'active' AND role IN ('admin', 'ellene') ORDER BY id");
        $member = $pdo->prepare('SELECT public_id FROM members WHERE id = :id LIMIT 1');
        $member->execute(['id' => $memberId]);
        $publicId = $member->fetchColumn();
        if (!is_string($publicId) || $publicId === '') return [];
        return self::pushMany(
            array_map('intval', $staff->fetchAll(PDO::FETCH_COLUMN)),
            $memberId,
            'member_joined',
            $displayName . ' joined MASRI HEAT using an invitation.',
            '/admin?tab=members&member=' . rawurlencode($publicId),
            'member',
            $memberId,
        );
    }

}
