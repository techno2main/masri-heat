<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait CommentsCommentQueries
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

}
