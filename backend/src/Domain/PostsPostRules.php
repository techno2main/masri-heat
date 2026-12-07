<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait PostsPostRules
{
private static function selectPostDto(): string
    {
        $framingColumns = self::supportsMediaFraming(Connection::pdo())
            ? 'p.media_position_x, p.media_position_y, p.media_zoom, '
            : '50 AS media_position_x, 50 AS media_position_y, 100 AS media_zoom, ';
        return 'SELECT p.id AS internal_id, p.public_id, author.public_id AS author_public_id, '
            . 'p.body, p.category, categories.title_en AS category_title, categories.title_fr AS category_title_fr, p.created_at, p.reactions_count, p.comments_count, '
            . $framingColumns
            . 'media.public_id AS media_public_id, media.mime_type AS media_mime, '
            . 'EXISTS (SELECT 1 FROM post_reactions viewer_reaction '
            . 'WHERE viewer_reaction.post_id = p.id AND viewer_reaction.member_id = :viewer_id) AS reacted '
            . 'FROM posts p INNER JOIN members author ON author.id = p.author_id '
            . "LEFT JOIN content_categories categories ON categories.section = 'agora' AND categories.slug = p.category "
            . 'LEFT JOIN media_assets media ON media.id = p.media_id';
    }

private static function supportsMediaFraming(PDO $pdo): bool
    {
        if (self::$supportsMediaFraming === null) {
            $query = $pdo->query(
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
                . "AND TABLE_NAME = 'posts' AND COLUMN_NAME IN ('media_position_x', 'media_position_y', 'media_zoom')",
            );
            self::$supportsMediaFraming = (int) $query->fetchColumn() === 3;
        }
        return self::$supportsMediaFraming;
    }

private static function lockActiveMember(PDO $pdo, int $memberId): void
    {
        $statement = $pdo->prepare("SELECT id FROM members WHERE id = :id AND status = 'active' FOR UPDATE");
        $statement->execute(['id' => $memberId]);
        if ($statement->fetchColumn() === false) {
            throw new \RuntimeException('The active member could not be locked.');
        }
    }

private static function assertPostRateLimit(PDO $pdo, int $memberId): void
    {
        $count = $pdo->prepare(
            'SELECT COUNT(*) FROM posts WHERE author_id = :member_id '
            . 'AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)',
        );
        $count->execute(['member_id' => $memberId]);
        if ((int) $count->fetchColumn() < 20) {
            return;
        }

        $retry = $pdo->prepare(
            'SELECT GREATEST(1, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), '
            . 'DATE_ADD(MIN(created_at), INTERVAL 1 HOUR))) FROM posts WHERE author_id = :member_id '
            . 'AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)',
        );
        $retry->execute(['member_id' => $memberId]);
        throw new RateLimitExceeded((int) $retry->fetchColumn());
    }

private static function canModerate(string $role): bool
    {
        return in_array($role, ['admin', 'ellene'], true);
    }

}
