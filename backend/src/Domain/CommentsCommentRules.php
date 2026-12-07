<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait CommentsCommentRules
{
private static function assertCommentRateLimit(PDO $pdo, int $memberId): void
    {
        $count = $pdo->prepare(
            'SELECT COUNT(*) FROM comments WHERE author_id = :member_id '
            . 'AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)',
        );
        $count->execute(['member_id' => $memberId]);
        if ((int) $count->fetchColumn() < 60) {
            return;
        }

        $retry = $pdo->prepare(
            'SELECT GREATEST(1, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), '
            . 'DATE_ADD(MIN(created_at), INTERVAL 1 HOUR))) FROM comments WHERE author_id = :member_id '
            . 'AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)',
        );
        $retry->execute(['member_id' => $memberId]);
        throw new RateLimitExceeded((int) $retry->fetchColumn());
    }

private static function recount(PDO $pdo, int $postId): void
    {
        $statement = $pdo->prepare(
            "UPDATE posts SET comments_count = (SELECT COUNT(*) FROM comments "
            . "WHERE post_id = :count_post_id AND status = 'published') WHERE id = :post_id",
        );
        $statement->execute(['count_post_id' => $postId, 'post_id' => $postId]);
    }

}
