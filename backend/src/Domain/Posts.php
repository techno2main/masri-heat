<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Posts
{
    private static ?bool $supportsMediaFraming = null;

    /** @return array{posts: list<array<string, mixed>>, total: int} */
    public static function search(
        ?string $category,
        ?string $author,
        int $page,
        int $perPage,
        int $viewerId,
    ): array {
        $where = ["p.status = 'published'", "author.status = 'active'"];
        $parameters = [];
        if ($category !== null) {
            $where[] = 'p.category = :category';
            $parameters['category'] = $category;
        }
        if ($author !== null) {
            $where[] = '(author.public_id = :author_public_id OR author.username = :author_username)';
            $parameters['author_public_id'] = $author;
            $parameters['author_username'] = $author;
        }
        $whereSql = implode(' AND ', $where);

        $count = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM posts p INNER JOIN members author ON author.id = p.author_id WHERE ' . $whereSql,
        );
        $count->execute($parameters);
        $total = (int) $count->fetchColumn();

        $statement = Connection::pdo()->prepare(
            self::selectPostDto() . ' WHERE ' . $whereSql
            . ' ORDER BY p.created_at DESC, p.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($parameters as $name => $value) {
            $statement->bindValue(':' . $name, $value, PDO::PARAM_STR);
        }
        $statement->bindValue(':viewer_id', $viewerId, PDO::PARAM_INT);
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();
        $rows = $statement->fetchAll();
        $commentRows = Comments::recentForPosts(
            array_map(static fn (array $row): int => (int) $row['internal_id'], $rows),
            20,
        );

        return [
            'posts' => array_map(
                static fn (array $row): array => WallDto::post(
                    $row,
                    $commentRows[(int) $row['internal_id']] ?? [],
                    (bool) $row['reacted'],
                ),
                $rows,
            ),
            'total' => $total,
        ];
    }

    /** Returns null when the post is missing, removed, or its author is inactive. */
    public static function find(string $publicId, int $viewerId): ?array
    {
        $statement = Connection::pdo()->prepare(
            self::selectPostDto()
            . " WHERE p.public_id = :public_id AND p.status = 'published' AND author.status = 'active' LIMIT 1",
        );
        $statement->bindValue(':public_id', $publicId, PDO::PARAM_STR);
        $statement->bindValue(':viewer_id', $viewerId, PDO::PARAM_INT);
        $statement->execute();
        $row = $statement->fetch();
        if (!is_array($row)) {
            return null;
        }

        $comments = Comments::recentForPosts([(int) $row['internal_id']], 50);
        return WallDto::post($row, $comments[(int) $row['internal_id']] ?? [], (bool) $row['reacted']);
    }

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

final class InvalidPostMedia extends \InvalidArgumentException
{
}
