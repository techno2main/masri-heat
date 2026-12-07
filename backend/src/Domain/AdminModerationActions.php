<?php

declare(strict_types=1);

namespace App\Domain;

use App\Auth\Passwords;
use App\Auth\Sessions;
use App\Db\Connection;
use App\Support\Ulid;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;
use Throwable;

trait AdminModerationActions
{
public static function moderatePost(string $publicId, int $actorId, string $ip, string $action, ?string $reason): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT id, status FROM posts WHERE public_id = :id FOR UPDATE');
            $select->execute(['id' => $publicId]);
            $post = $select->fetch();
            if (!is_array($post)) {
                $pdo->rollBack();
                return 'not_found';
            }
            $postId = (int) $post['id'];
            if ($action === 'restore') {
                $update = $pdo->prepare("UPDATE posts SET status = 'published', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } elseif ($action === 'hide') {
                $update = $pdo->prepare("UPDATE posts SET status = 'hidden', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } else {
                $update = $pdo->prepare("UPDATE posts SET status = 'removed', removed_at = UTC_TIMESTAMP(), removed_by = :actor WHERE id = :id");
                $update->bindValue(':actor', $actorId, PDO::PARAM_INT);
            }
            $update->bindValue(':id', $postId, PDO::PARAM_INT);
            $update->execute();
            self::audit($pdo, $actorId, 'post.moderate.' . $action, 'post', $postId, ['reason' => $reason, 'previousStatus' => $post['status'], 'status' => $action === 'restore' ? 'published' : ($action === 'hide' ? 'hidden' : 'removed')], $ip);
            $pdo->commit();
            $lookup = $pdo->prepare(
                'SELECT p.id, p.public_id, p.category, p.body, p.created_at, p.status, p.reactions_count, p.comments_count, '
                . 'author.public_id AS author_public_id, author.display_name AS author_display_name, author.username AS author_username, '
                . 'author.role AS author_role, media.public_id AS media_public_id FROM posts p '
                . 'INNER JOIN members author ON author.id = p.author_id LEFT JOIN media_assets media ON media.id = p.media_id WHERE p.id = :id',
            );
            $lookup->execute(['id' => $postId]);
            $row = $lookup->fetch();
            return is_array($row) ? self::postDto($row) : 'not_found';
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

public static function moderateComment(string $publicId, int $actorId, string $ip, string $action, string $reason): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT id, post_id, status FROM comments WHERE public_id = :id FOR UPDATE');
            $select->execute(['id' => $publicId]);
            $comment = $select->fetch();
            if (!is_array($comment)) {
                $pdo->rollBack();
                return 'not_found';
            }
            $commentId = (int) $comment['id'];
            $postId = (int) $comment['post_id'];
            if ($action === 'hide') {
                $update = $pdo->prepare("UPDATE comments SET status = 'hidden', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } elseif ($action === 'restore') {
                $update = $pdo->prepare("UPDATE comments SET status = 'published', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } else {
                $update = $pdo->prepare("UPDATE comments SET status = 'removed', removed_at = UTC_TIMESTAMP(), removed_by = :actor WHERE id = :id");
                $update->bindValue(':actor', $actorId, PDO::PARAM_INT);
            }
            $update->bindValue(':id', $commentId, PDO::PARAM_INT);
            $update->execute();
            $recount = $pdo->prepare("UPDATE posts SET comments_count = (SELECT COUNT(*) FROM comments WHERE post_id = :count_post_id AND status = 'published') WHERE id = :post_id");
            $recount->execute(['count_post_id' => $postId, 'post_id' => $postId]);
            self::audit($pdo, $actorId, 'comment.moderate.' . $action, 'comment', $commentId, [
                'reason' => $reason,
                'previousStatus' => $comment['status'],
                'status' => $action === 'restore' ? 'published' : ($action === 'hide' ? 'hidden' : 'removed'),
            ], $ip);
            $pdo->commit();
            return ['id' => $publicId, 'status' => $action === 'restore' ? 'published' : ($action === 'hide' ? 'hidden' : 'removed')];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

private static function postDto(array $row): array
    {
        return ['id' => (string) $row['public_id'], 'authorId' => (string) $row['author_public_id'], 'text' => (string) $row['body'], 'image' => $row['media_public_id'] === null ? null : '/api/v1/media/' . $row['media_public_id'], 'category' => (string) $row['category'], 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime((string) $row['created_at'] . ' UTC')), 'reactions' => (int) $row['reactions_count'], 'reacted' => false, 'comments' => [], 'commentsCount' => (int) $row['comments_count'], 'status' => (string) $row['status']];
    }

}
