<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait PostsPostMutations
{
    /** @return array<string, mixed> */
    public static function create(int $memberId, string $text, string $category, ?string $mediaPublicId): array
    {
        $pdo = Connection::pdo();
        $categoryCheck = $pdo->prepare("SELECT 1 FROM content_categories WHERE section = 'agora' AND slug = :slug LIMIT 1");
        $categoryCheck->execute(['slug' => $category]);
        if ($categoryCheck->fetchColumn() === false) throw new \InvalidArgumentException('The post category is invalid.');
        $pdo->beginTransaction();
        try {
            self::lockActiveMember($pdo, $memberId);
            self::assertPostRateLimit($pdo, $memberId);

            $mediaId = null;
            if ($mediaPublicId !== null) {
                $media = $pdo->prepare(
                    'SELECT id FROM media_assets WHERE public_id = :public_id AND owner_id = :owner_id FOR UPDATE',
                );
                $media->execute(['public_id' => $mediaPublicId, 'owner_id' => $memberId]);
                $foundMediaId = $media->fetchColumn();
                if ($foundMediaId === false) {
                    throw new InvalidPostMedia();
                }
                $mediaId = (int) $foundMediaId;
            }

            $publicId = Ulid::generate();
            $insert = $pdo->prepare(
                'INSERT INTO posts (public_id, author_id, category, body, media_id, status, reactions_count, comments_count) '
                . "VALUES (:public_id, :author_id, :category, :body, :media_id, 'published', 0, 0)",
            );
            $insert->execute([
                'public_id' => $publicId,
                'author_id' => $memberId,
                'category' => $category,
                'body' => $text,
                'media_id' => $mediaId,
            ]);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        $post = self::find($publicId, $memberId);
        if ($post === null) {
            throw new \RuntimeException('The created post could not be loaded.');
        }
        return $post;
    }

public static function updateCategory(string $publicId, string $category): bool
    {
        $pdo = Connection::pdo();
        $valid = $pdo->prepare("SELECT 1 FROM content_categories WHERE section = 'agora' AND slug = :slug LIMIT 1");
        $valid->execute(['slug' => $category]);
        if ($valid->fetchColumn() === false) return false;
        $exists = $pdo->prepare("SELECT 1 FROM posts WHERE public_id = :id AND status = 'published' LIMIT 1");
        $exists->execute(['id' => $publicId]);
        if ($exists->fetchColumn() === false) return false;
        $update = $pdo->prepare("UPDATE posts SET category = :category WHERE public_id = :id AND status = 'published'");
        $update->execute(['category' => $category, 'id' => $publicId]);
        return true;
    }

/** @return 'updated'|'forbidden'|'not_found' */
    public static function updateMediaFraming(string $publicId, int $memberId, int $x, int $y, int $zoom): string
    {
        $pdo = Connection::pdo();
        if (!self::supportsMediaFraming($pdo)) {
            return 'unavailable';
        }
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare(
                'SELECT p.id, p.author_id, p.status, media.mime_type FROM posts p '
                . 'LEFT JOIN media_assets media ON media.id = p.media_id WHERE p.public_id = :public_id FOR UPDATE',
            );
            $select->execute(['public_id' => $publicId]);
            $post = $select->fetch();
            if (!is_array($post) || $post['status'] !== 'published' || !is_string($post['mime_type']) || !str_starts_with($post['mime_type'], 'image/')) {
                $pdo->rollBack();
                return 'not_found';
            }
            if ((int) $post['author_id'] !== $memberId) {
                $pdo->rollBack();
                return 'forbidden';
            }
            $update = $pdo->prepare(
                'UPDATE posts SET media_position_x = :x, media_position_y = :y, media_zoom = :zoom WHERE id = :id',
            );
            $update->execute(['x' => $x, 'y' => $y, 'zoom' => $zoom, 'id' => (int) $post['id']]);
            $pdo->commit();
            return 'updated';
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
    }

/** @return 'deleted'|'forbidden'|'not_found' */
    public static function softDelete(string $publicId, int $memberId, string $role): string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT id, author_id, status FROM posts WHERE public_id = :public_id FOR UPDATE');
            $select->execute(['public_id' => $publicId]);
            $post = $select->fetch();
            if (!is_array($post)) {
                $pdo->rollBack();
                return 'not_found';
            }
            if ((int) $post['author_id'] !== $memberId && !self::canModerate($role)) {
                $pdo->rollBack();
                return 'forbidden';
            }
            if ($post['status'] === 'removed') {
                $pdo->commit();
                return 'deleted';
            }

            $postId = (int) $post['id'];
            $remove = $pdo->prepare(
                "UPDATE posts SET status = 'removed', removed_at = UTC_TIMESTAMP(), removed_by = :removed_by, "
                . 'reactions_count = (SELECT COUNT(*) FROM post_reactions WHERE post_id = :reaction_post_id), '
                . 'comments_count = (SELECT COUNT(*) FROM comments WHERE post_id = :comment_post_id AND status = \'published\') '
                . 'WHERE id = :post_id',
            );
            $remove->execute([
                'removed_by' => $memberId,
                'reaction_post_id' => $postId,
                'comment_post_id' => $postId,
                'post_id' => $postId,
            ]);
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
