<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Comments
{
    /** @param list<int> $postIds
     *  @return array<int, list<array<string, mixed>>>
     */
    public static function recentForPosts(array $postIds, int $limit): array
    {
        if ($postIds === []) {
            return [];
        }

        $placeholders = implode(', ', array_fill(0, count($postIds), '?'));
        $statement = Connection::pdo()->prepare(
            'SELECT public_id, post_id, author_public_id, body, created_at FROM ('
            . 'SELECT c.public_id, c.post_id, author.public_id AS author_public_id, c.body, c.created_at, '
            . 'ROW_NUMBER() OVER (PARTITION BY c.post_id ORDER BY c.created_at DESC, c.id DESC) AS comment_position '
            . 'FROM comments c INNER JOIN members author ON author.id = c.author_id '
            . 'WHERE c.status = \'published\' AND c.post_id IN (' . $placeholders . ')'
            . ') ranked_comments WHERE comment_position <= ? ORDER BY created_at DESC',
        );
        foreach ($postIds as $index => $postId) {
            $statement->bindValue($index + 1, $postId, PDO::PARAM_INT);
        }
        $statement->bindValue(count($postIds) + 1, $limit, PDO::PARAM_INT);
        $statement->execute();

        $grouped = [];
        foreach ($statement->fetchAll() as $row) {
            $postId = (int) $row['post_id'];
            $grouped[$postId] ??= [];
            $grouped[$postId][] = WallDto::comment($row);
        }
        return $grouped;
    }

    /** @return array{comments: list<array<string, mixed>>, total: int}|null */
    public static function forPost(string $postPublicId, int $page, int $perPage): ?array
    {
        $pdo = Connection::pdo();
        $post = $pdo->prepare(
            "SELECT id FROM posts WHERE public_id = :public_id AND status = 'published' LIMIT 1",
        );
        $post->execute(['public_id' => $postPublicId]);
        $postId = $post->fetchColumn();
        if ($postId === false) {
            return null;
        }

        $totalQuery = $pdo->prepare(
            "SELECT COUNT(*) FROM comments WHERE post_id = :post_id AND status = 'published'",
        );
        $totalQuery->execute(['post_id' => $postId]);
        $total = (int) $totalQuery->fetchColumn();

        $statement = $pdo->prepare(
            'SELECT c.public_id, author.public_id AS author_public_id, c.body, c.created_at '
            . 'FROM comments c INNER JOIN members author ON author.id = c.author_id '
            . "WHERE c.post_id = :post_id AND c.status = 'published' "
            . 'ORDER BY c.created_at DESC, c.id DESC LIMIT :limit OFFSET :offset',
        );
        $statement->bindValue(':post_id', (int) $postId, PDO::PARAM_INT);
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();

        return [
            'comments' => array_map([WallDto::class, 'comment'], $statement->fetchAll()),
            'total' => $total,
        ];
    }

    /** @return array<string, mixed>|null */
    public static function create(int $memberId, string $postPublicId, string $text): ?array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $member = $pdo->prepare("SELECT id FROM members WHERE id = :id AND status = 'active' FOR UPDATE");
            $member->execute(['id' => $memberId]);
            if ($member->fetchColumn() === false) {
                throw new \RuntimeException('The active member could not be locked.');
            }

            $post = $pdo->prepare(
                "SELECT id FROM posts WHERE public_id = :public_id AND status = 'published' FOR UPDATE",
            );
            $post->execute(['public_id' => $postPublicId]);
            $postId = $post->fetchColumn();
            if ($postId === false) {
                $pdo->rollBack();
                return null;
            }
            self::assertCommentRateLimit($pdo, $memberId);

            $publicId = Ulid::generate();
            $insert = $pdo->prepare(
                'INSERT INTO comments (public_id, post_id, author_id, body, status) '
                . "VALUES (:public_id, :post_id, :author_id, :body, 'published')",
            );
            $insert->execute([
                'public_id' => $publicId,
                'post_id' => (int) $postId,
                'author_id' => $memberId,
                'body' => $text,
            ]);
            Notifications::postCommented((int) $postId, (int) $pdo->lastInsertId(), $memberId);
            self::recount($pdo, (int) $postId);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        $statement = $pdo->prepare(
            'SELECT c.public_id, author.public_id AS author_public_id, c.body, c.created_at '
            . 'FROM comments c INNER JOIN members author ON author.id = c.author_id '
            . 'WHERE c.public_id = :public_id LIMIT 1',
        );
        $statement->execute(['public_id' => $publicId]);
        $row = $statement->fetch();
        return is_array($row) ? WallDto::comment($row) : null;
    }

    /** @return 'deleted'|'forbidden'|'not_found' */
    public static function softDelete(string $publicId, int $memberId, string $role): string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $statement = $pdo->prepare(
                'SELECT id, post_id, author_id FROM comments WHERE public_id = :public_id FOR UPDATE',
            );
            $statement->execute(['public_id' => $publicId]);
            $comment = $statement->fetch();
            if (!is_array($comment)) {
                $pdo->rollBack();
                return 'not_found';
            }
            if ((int) $comment['author_id'] !== $memberId && !in_array($role, ['admin', 'ellene'], true)) {
                $pdo->rollBack();
                return 'forbidden';
            }

            $remove = $pdo->prepare(
                "UPDATE comments SET status = 'removed', removed_at = UTC_TIMESTAMP(), removed_by = :removed_by "
                . 'WHERE id = :comment_id AND status <> \'removed\'',
            );
            $remove->execute(['removed_by' => $memberId, 'comment_id' => (int) $comment['id']]);
            self::recount($pdo, (int) $comment['post_id']);
            $pdo->commit();
            return 'deleted';
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
    }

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
