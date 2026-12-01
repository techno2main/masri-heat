<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Notifications
{
    private const KINDS = ['post', 'comment', 'reaction', 'event', 'announcement', 'premium', 'member_joined'];

    /**
     * Inserts one notification for each distinct active recipient except the actor.
     * Returns the generated public IDs so callers can audit or test the exact fan-out.
     *
     * @param list<int> $recipientIds
     * @return list<string>
     */
    public static function pushMany(
        array $recipientIds,
        int $actorId,
        string $kind,
        string $message,
        string $link,
        ?string $subjectType = null,
        ?int $subjectId = null,
    ): array {
        self::validatePayload($actorId, $kind, $message, $link, $subjectType, $subjectId);
        $recipientIds = array_values(array_unique(array_filter(
            array_map('intval', $recipientIds),
            static fn (int $id): bool => $id > 0 && $id !== $actorId,
        )));
        if ($recipientIds === []) {
            return [];
        }

        $pdo = Connection::pdo();
        $ownsTransaction = !$pdo->inTransaction();
        if ($ownsTransaction) {
            $pdo->beginTransaction();
        }
        try {
            $placeholders = implode(', ', array_fill(0, count($recipientIds), '?'));
            $recipients = $pdo->prepare(
                "SELECT id FROM members WHERE status = 'active' AND id <> ? AND id IN ($placeholders) ORDER BY id",
            );
            $recipients->execute(array_merge([$actorId], $recipientIds));
            $activeIds = array_map('intval', $recipients->fetchAll(PDO::FETCH_COLUMN));
            if ($activeIds === []) {
                if ($ownsTransaction) {
                    $pdo->commit();
                }
                return [];
            }

            $publicIds = [];
            foreach (array_chunk($activeIds, 200) as $batch) {
                $rows = [];
                $values = [];
                foreach ($batch as $memberId) {
                    $publicId = Ulid::generate();
                    $publicIds[] = $publicId;
                    $rows[] = '(?, ?, ?, ?, ?, ?, ?, ?)';
                    array_push(
                        $values,
                        $publicId,
                        $memberId,
                        $kind,
                        $message,
                        $link,
                        $actorId,
                        $subjectType,
                        $subjectId,
                    );
                }
                $insert = $pdo->prepare(
                    'INSERT INTO notifications '
                    . '(public_id, member_id, kind, message, link, actor_id, subject_type, subject_id) VALUES '
                    . implode(', ', $rows),
                );
                $insert->execute($values);
            }

            if ($ownsTransaction) {
                $pdo->commit();
            }
            return $publicIds;
        } catch (Throwable $exception) {
            if ($ownsTransaction && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
    }

    /** Notifies the post author after a newly inserted comment. */
    public static function postCommented(int $postId, int $commentId, int $actorId): array
    {
        $context = self::postActorContext($postId, $actorId);
        if ($context === null) {
            return [];
        }
        return self::pushMany(
            [(int) $context['recipient_id']],
            $actorId,
            'comment',
            $context['actor_name'] . " commented on " . $context['recipient_name'] . "'s post",
            '/wall',
            'comment',
            $commentId,
        );
    }

    /** Notifies the post author once when a new reaction row is inserted. */
    public static function postReacted(int $postId, int $actorId): array
    {
        $context = self::postActorContext($postId, $actorId);
        if ($context === null) {
            return [];
        }
        return self::pushMany(
            [(int) $context['recipient_id']],
            $actorId,
            'reaction',
            $context['actor_name'] . " reacted to " . $context['recipient_name'] . "'s post",
            '/wall',
            'post',
            $postId,
        );
    }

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
            '/sanctuary',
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
                    'premium_item' => is_string($row['premium_public_id']) ? '/sanctuary#premium-' . $row['premium_public_id'] : '/sanctuary?unavailable=1',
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
