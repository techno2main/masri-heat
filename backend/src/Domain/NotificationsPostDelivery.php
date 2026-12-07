<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait NotificationsPostDelivery
{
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

}
