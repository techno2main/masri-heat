<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait NotificationsInbox
{
    /** Counts are independent of inbox pagination. Staff queues are visible only to staff. */
    public static function sectionCounts(int $memberId, string $role): array
    {
        $pdo = Connection::pdo();
        $q = $pdo->prepare("SELECT SUBSTRING_INDEX(SUBSTRING_INDEX(link, '?', 1), '#', 1) AS path, COUNT(*) AS n
            FROM notifications WHERE member_id = ? AND read_at IS NULL GROUP BY path");
        $q->execute([$memberId]);
        $counts = [];
        foreach ($q as $row) {
            $section = '/' . explode('/', ltrim($row['path'], '/'))[0];
            $counts[$section] = ($counts[$section] ?? 0) + (int) $row['n'];
        }
        $events = $pdo->prepare("SELECT COUNT(*) FROM events e WHERE e.status='scheduled' AND e.starts_at > UTC_TIMESTAMP()
            AND (e.premium_only=0 OR ? <> 'member')
            AND NOT EXISTS (SELECT 1 FROM event_rsvps r WHERE r.member_id=? AND r.event_id=e.id)");
        $events->execute([$role, $memberId]);
        $counts['/events'] = (int) $events->fetchColumn();
        $billing = $pdo->prepare("SELECT COUNT(*) FROM subscriptions WHERE member_id=? AND status='past_due' AND current_period_end > UTC_TIMESTAMP()");
        $billing->execute([$memberId]);
        $counts['/membership'] = ($counts['/membership'] ?? 0) + (int) $billing->fetchColumn();
        if (in_array($role, ['admin', 'ellene'], true)) {
            $counts['adminModeration'] = (int) $pdo->query("SELECT (SELECT COUNT(*) FROM posts WHERE status='pending')
                + (SELECT COUNT(*) FROM comments WHERE status='pending')")->fetchColumn();
            $counts['adminOrders'] = (int) $pdo->query("SELECT COUNT(*) FROM orders WHERE status='paid' AND fulfillment_status <> 'completed'")->fetchColumn();
            $counts['/admin'] = ($counts['/admin'] ?? 0) + $counts['adminModeration'] + $counts['adminOrders'];
        }
        return $counts;
    }

/** @return array{notifications: list<array<string, mixed>>, total: int, unread: int} */
    public static function inbox(int $memberId, bool $unreadOnly, int $page, int $perPage): array
    {
        $pdo = Connection::pdo();
        $unreadQuery = $pdo->prepare(
            'SELECT COUNT(*) FROM notifications WHERE member_id = :member_id AND read_at IS NULL',
        );
        $unreadQuery->execute(['member_id' => $memberId]);
        $unread = (int) $unreadQuery->fetchColumn();

        $filter = $unreadOnly ? ' AND read_at IS NULL' : '';
        $count = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE member_id = :member_id' . $filter);
        $count->execute(['member_id' => $memberId]);
        $total = (int) $count->fetchColumn();

        $statement = $pdo->prepare(
            'SELECT n.public_id, n.kind, n.message, n.link, n.subject_type, n.subject_id, e.public_id AS event_public_id, '
            . 'p.public_id AS post_public_id, c.public_id AS comment_public_id, cp.public_id AS comment_post_public_id, a.public_id AS announcement_public_id, pi.public_id AS premium_public_id, '
            . 'n.created_at, n.read_at FROM notifications n '
            . 'LEFT JOIN events e ON n.subject_type = \'event\' AND n.subject_id = e.id '
            . 'LEFT JOIN posts p ON n.subject_type = \'post\' AND n.subject_id = p.id AND p.status = \'published\' '
            . 'LEFT JOIN comments c ON n.subject_type = \'comment\' AND n.subject_id = c.id AND c.status = \'published\' '
            . 'LEFT JOIN posts cp ON cp.id = c.post_id AND cp.status = \'published\' '
            . 'LEFT JOIN announcements a ON n.subject_type = \'announcement\' AND n.subject_id = a.id AND a.status = \'published\' '
            . 'LEFT JOIN premium_items pi ON n.subject_type = \'premium_item\' AND n.subject_id = pi.id AND pi.status = \'published\' '
            . 'WHERE n.member_id = :member_id' . str_replace('read_at', 'n.read_at', $filter)
            . ' ORDER BY n.created_at DESC, n.id DESC LIMIT :limit OFFSET :offset',
        );
        $statement->bindValue(':member_id', $memberId, PDO::PARAM_INT);
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();

        return [
            'notifications' => array_map(static fn (array $row): array => [
                'id' => (string) $row['public_id'],
                'kind' => (string) $row['kind'],
                'text' => (string) $row['message'],
                'createdAt' => (new \DateTimeImmutable((string) $row['created_at'], new \DateTimeZone('UTC')))
                    ->setTimezone(new \DateTimeZone('UTC'))
                    ->format('Y-m-d\TH:i:s\Z'),
                'link' => match ($row['subject_type']) {
                    'event' => is_string($row['event_public_id']) ? '/events#event-' . $row['event_public_id'] : '/events?missing=1',
                    'post' => is_string($row['post_public_id'])
                        ? '/wall?post=' . rawurlencode($row['post_public_id']) . '#post-' . $row['post_public_id']
                        : '/wall?unavailable=1',
                    'comment' => is_string($row['comment_public_id']) && is_string($row['comment_post_public_id'])
                        ? '/wall?post=' . rawurlencode($row['comment_post_public_id']) . '#comment-' . $row['comment_public_id']
                        : '/wall?unavailable=1',
                    'announcement' => is_string($row['announcement_public_id']) ? '/ellene#announcement-' . $row['announcement_public_id'] : '/ellene?unavailable=1',
                    'premium_item' => is_string($row['premium_public_id']) ? '/ellene#premium-' . $row['premium_public_id'] : '/ellene?unavailable=1',
                    default => (string) $row['link'],
                },
                'subjectType' => $row['subject_type'] === null ? null : (string) $row['subject_type'],
                'subjectId' => $row['subject_type'] === 'event' && is_string($row['event_public_id'])
                    ? (string) $row['event_public_id'] : ($row['subject_id'] === null ? null : (string) $row['subject_id']),
                'readAt' => $row['read_at'] === null ? null : (new \DateTimeImmutable((string) $row['read_at'], new \DateTimeZone('UTC')))->format('Y-m-d\TH:i:s\Z'),
            ], $statement->fetchAll()),
            'total' => $total,
            'unread' => $unread,
        ];
    }

public static function markRead(int $memberId, string $publicId): bool
    {
        $statement = Connection::pdo()->prepare(
            'UPDATE notifications SET read_at = COALESCE(read_at, UTC_TIMESTAMP()) '
            . 'WHERE member_id = :member_id AND public_id = :public_id',
        );
        $statement->execute(['member_id' => $memberId, 'public_id' => $publicId]);
        return $statement->rowCount() > 0 || self::existsForMember($memberId, $publicId);
    }

public static function markAllRead(int $memberId): int
    {
        $statement = Connection::pdo()->prepare(
            'UPDATE notifications SET read_at = UTC_TIMESTAMP() WHERE member_id = :member_id AND read_at IS NULL',
        );
        $statement->execute(['member_id' => $memberId]);
        return self::unreadCount($memberId);
    }

public static function unreadCount(int $memberId): int
    {
        $statement = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM notifications WHERE member_id = :member_id AND read_at IS NULL',
        );
        $statement->execute(['member_id' => $memberId]);
        return (int) $statement->fetchColumn();
    }

private static function existsForMember(int $memberId, string $publicId): bool
    {
        $statement = Connection::pdo()->prepare(
            'SELECT 1 FROM notifications WHERE member_id = :member_id AND public_id = :public_id LIMIT 1',
        );
        $statement->execute(['member_id' => $memberId, 'public_id' => $publicId]);
        return $statement->fetchColumn() !== false;
    }

}
