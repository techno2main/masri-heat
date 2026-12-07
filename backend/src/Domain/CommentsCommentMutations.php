<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait CommentsCommentMutations
{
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

}
