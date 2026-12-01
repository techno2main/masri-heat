<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Media\Storage;
use PDO;
use Throwable;

final class Maintenance
{
    private const MEDIA_REFERENCES = <<<'SQL'
        NOT EXISTS (SELECT 1 FROM posts WHERE media_id = media_assets.id)
        AND NOT EXISTS (SELECT 1 FROM members WHERE CONCAT('/api/v1/media/', media_assets.public_id) IN (avatar_url, cover_url))
        AND NOT EXISTS (SELECT 1 FROM announcements WHERE media_id = media_assets.id)
        AND NOT EXISTS (SELECT 1 FROM events WHERE media_id = media_assets.id)
        AND NOT EXISTS (SELECT 1 FROM gallery_items WHERE media_id = media_assets.id OR thumbnail_media_id = media_assets.id)
        AND NOT EXISTS (SELECT 1 FROM premium_items WHERE media_id = media_assets.id OR asset_id = media_assets.id)
        AND NOT EXISTS (SELECT 1 FROM products WHERE media_id = media_assets.id)
        AND NOT EXISTS (SELECT 1 FROM newsletters WHERE cover_media_id = media_assets.id)
        AND NOT EXISTS (SELECT 1 FROM newsletter_blocks WHERE media_id = media_assets.id)
        SQL;

    /** @return array{subscriptions_expired: int, notifications_pruned: int, login_attempts_pruned: int, media_pruned: int} */
    public static function run(?PDO $pdo = null): array
    {
        $pdo ??= Connection::pdo();

        return [
            'subscriptions_expired' => self::expireSubscriptions($pdo),
            'notifications_pruned' => self::pruneNotifications($pdo),
            'login_attempts_pruned' => self::pruneLoginAttempts($pdo),
            'media_pruned' => self::pruneOrphanMedia($pdo),
        ];
    }

    private static function expireSubscriptions(PDO $pdo): int
    {
        $members = $pdo->query(
            "SELECT DISTINCT member_id FROM subscriptions "
            . "WHERE status IN ('active', 'past_due') AND current_period_end <= UTC_TIMESTAMP()",
        )->fetchAll(PDO::FETCH_COLUMN);
        $expired = 0;

        foreach ($members as $memberId) {
            $pdo->beginTransaction();
            try {
                $lockMember = $pdo->prepare('SELECT id FROM members WHERE id = :id FOR UPDATE');
                $lockMember->execute(['id' => (int) $memberId]);
                if ($lockMember->fetchColumn() === false) {
                    $pdo->commit();
                    continue;
                }

                $update = $pdo->prepare(
                    "UPDATE subscriptions SET status = 'expired' "
                    . "WHERE member_id = :member AND status IN ('active', 'past_due') "
                    . 'AND current_period_end <= UTC_TIMESTAMP()',
                );
                $update->execute(['member' => (int) $memberId]);
                $expired += $update->rowCount();
                Billing::syncRole((int) $memberId, $pdo);
                $pdo->commit();
            } catch (Throwable $exception) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $exception;
            }
        }

        return $expired;
    }

    private static function pruneNotifications(PDO $pdo): int
    {
        return self::deleteInBatches(
            $pdo,
            'DELETE FROM notifications WHERE read_at IS NOT NULL '
                . 'AND read_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 12 MONTH) LIMIT 5000',
        );
    }

    private static function pruneLoginAttempts(PDO $pdo): int
    {
        return self::deleteInBatches(
            $pdo,
            'DELETE FROM login_attempts '
                . 'WHERE attempted_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) LIMIT 5000',
        );
    }

    private static function deleteInBatches(PDO $pdo, string $sql): int
    {
        $statement = $pdo->prepare($sql);
        $deleted = 0;
        do {
            $statement->execute();
            $batch = $statement->rowCount();
            $deleted += $batch;
        } while ($batch === 5000);

        return $deleted;
    }

    private static function pruneOrphanMedia(PDO $pdo): int
    {
        $query = $pdo->query(
            'SELECT id, storage_path FROM media_assets '
                . 'WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) '
                . 'AND ' . self::MEDIA_REFERENCES . ' LIMIT 100',
        );
        $candidates = $query->fetchAll(PDO::FETCH_ASSOC);
        $deleted = 0;

        foreach ($candidates as $candidate) {
            $relativePath = (string) $candidate['storage_path'];
            $pdo->beginTransaction();
            try {
                $delete = $pdo->prepare(
                    'DELETE FROM media_assets WHERE id = :id '
                        . 'AND created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) '
                        . 'AND ' . self::MEDIA_REFERENCES,
                );
                $delete->execute(['id' => (int) $candidate['id']]);
                $wasDeleted = $delete->rowCount() === 1;
                $pdo->commit();

                if (!$wasDeleted) {
                    continue;
                }

                $deleted++;
                try {
                    $path = Storage::resolve($relativePath);
                    if (!unlink($path)) {
                        error_log('Cron could not unlink an orphan media file.');
                    }
                } catch (Throwable $exception) {
                    error_log('Cron could not resolve an orphan media file: ' . $exception->getMessage());
                }
            } catch (Throwable $exception) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                // A concurrent media reference or database error is retried on the next cron run.
                error_log('Cron skipped an orphan media candidate: ' . $exception->getMessage());
            }
        }

        return $deleted;
    }
}
