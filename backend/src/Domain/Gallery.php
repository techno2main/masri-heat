<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Gallery
{
    /** @return list<array<string, mixed>> */
    public static function collections(): array
    {
        $query = Connection::pdo()->query(
            "SELECT slug, title, description FROM collections WHERE section = 'gallery' ORDER BY sort_order, id",
        );
        return array_map(static fn (array $row): array => [
            'id' => (string) $row['slug'],
            'title' => (string) $row['title'],
            'description' => (string) $row['description'],
        ], $query->fetchAll());
    }

    /** @return array{categories: list<array<string, mixed>>, collections: list<array<string, mixed>>} */
    public static function taxonomy(string $section): array
    {
        $pdo = Connection::pdo();
        $categories = $pdo->prepare('SELECT slug, title_en AS title, title_fr AS titleFr, sort_order AS sortOrder FROM content_categories WHERE section = :section ORDER BY sort_order, slug');
        $categories->execute(['section' => $section]);
        $collectionRows = [];
        if ($section !== 'agora') {
            $collections = $pdo->prepare('SELECT slug, title, title_fr AS titleFr, description, description_fr AS descriptionFr, sort_order AS sortOrder FROM collections WHERE section = :section ORDER BY sort_order, id');
            $collections->execute(['section' => $section]);
            $collectionRows = $collections->fetchAll(PDO::FETCH_ASSOC);
        }
        return ['categories' => $categories->fetchAll(PDO::FETCH_ASSOC), 'collections' => $collectionRows];
    }

    public static function saveCategory(
        string $section,
        string $slug,
        string $title,
        string $titleFr,
        ?string $previousSlug = null,
    ): string
    {
        $pdo = Connection::pdo();
        if ($previousSlug !== null) {
            $pdo->beginTransaction();
            try {
                $existing = $pdo->prepare(
                    'SELECT 1 FROM content_categories WHERE section = :section AND slug = :slug FOR UPDATE',
                );
                $existing->execute(['section' => $section, 'slug' => $previousSlug]);
                if ($existing->fetchColumn() === false) {
                    $pdo->rollBack();
                    return 'not_found';
                }

                if ($previousSlug !== $slug) {
                    $duplicate = $pdo->prepare(
                        'SELECT 1 FROM content_categories WHERE section = :section AND slug = :slug LIMIT 1',
                    );
                    $duplicate->execute(['section' => $section, 'slug' => $slug]);
                    if ($duplicate->fetchColumn() !== false) {
                        $pdo->rollBack();
                        return 'taken';
                    }
                }

                $query = $pdo->prepare(
                    'UPDATE content_categories SET slug = :slug, title_en = :title, title_fr = :title_fr '
                    . 'WHERE section = :section AND slug = :previous_slug',
                );
                $query->execute([
                    'section' => $section,
                    'slug' => $slug,
                    'previous_slug' => $previousSlug,
                    'title' => $title,
                    'title_fr' => $titleFr,
                ]);
                // The taxonomy foreign keys cascade this stable ID change to posts and creations.
                $pdo->commit();
                return 'saved';
            } catch (Throwable $error) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $error;
            }
        }

        $query = Connection::pdo()->prepare(
            'INSERT INTO content_categories (section, slug, title_en, title_fr) VALUES (:section, :slug, :title, :title_fr) '
            . 'ON DUPLICATE KEY UPDATE title_en = VALUES(title_en), title_fr = VALUES(title_fr)',
        );
        $query->execute(['section' => $section, 'slug' => $slug, 'title' => $title, 'title_fr' => $titleFr]);
        return 'saved';
    }

    public static function deleteCategory(string $section, string $slug): bool
    {
        $pdo = Connection::pdo();
        $used = $pdo->prepare('SELECT 1 FROM gallery_items WHERE section = :section AND category = :slug LIMIT 1');
        $used->execute(['section' => $section, 'slug' => $slug]);
        if ($used->fetchColumn() !== false) return false;
        if ($section === 'agora') {
            $usedByPosts = $pdo->prepare('SELECT 1 FROM posts WHERE category = :slug LIMIT 1');
            $usedByPosts->execute(['slug' => $slug]);
            if ($usedByPosts->fetchColumn() !== false) return false;
        }
        $query = $pdo->prepare('DELETE FROM content_categories WHERE section = :section AND slug = :slug');
        $query->execute(['section' => $section, 'slug' => $slug]);
        return $query->rowCount() > 0;
    }

    public static function saveCollection(string $section, string $slug, string $title, string $titleFr, string $description, string $descriptionFr): void
    {
        $query = Connection::pdo()->prepare(
            'INSERT INTO collections (section, slug, title, title_fr, description, description_fr) '
            . 'VALUES (:section, :slug, :title, :title_fr, :description, :description_fr) '
            . 'ON DUPLICATE KEY UPDATE title = VALUES(title), title_fr = VALUES(title_fr), description = VALUES(description), description_fr = VALUES(description_fr)',
        );
        $query->execute(['section' => $section, 'slug' => $slug, 'title' => $title, 'title_fr' => $titleFr, 'description' => $description, 'description_fr' => $descriptionFr]);
    }

    public static function deleteCollection(string $section, string $slug): bool
    {
        $query = Connection::pdo()->prepare('DELETE FROM collections WHERE section = :section AND slug = :slug');
        $query->execute(['section' => $section, 'slug' => $slug]);
        return $query->rowCount() > 0;
    }

    public static function updateCategory(string $publicId, string $category): bool
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $item = $pdo->prepare('SELECT id, section FROM gallery_items WHERE public_id = :id AND status IN (\'published\', \'pending\') FOR UPDATE');
            $item->execute(['id' => $publicId]);
            $row = $item->fetch(PDO::FETCH_ASSOC);
            if (!is_array($row)) { $pdo->rollBack(); return false; }
            $valid = $pdo->prepare('SELECT 1 FROM content_categories WHERE section = :section AND slug = :slug');
            $valid->execute(['section' => $row['section'], 'slug' => $category]);
            if ($valid->fetchColumn() === false) { $pdo->rollBack(); return false; }
            $update = $pdo->prepare('UPDATE gallery_items SET category = :category WHERE id = :id');
            $update->execute(['category' => $category, 'id' => $row['id']]);
            $pdo->commit();
            return true;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    /** @param array<string, mixed> $data */
    public static function updateSanctuaryItem(string $publicId, array $data, int $actorId): bool
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare(
                "SELECT id FROM gallery_items WHERE public_id = :public_id AND section = 'sanctuary' AND status = 'published' FOR UPDATE",
            );
            $query->execute(['public_id' => $publicId]);
            $itemId = $query->fetchColumn();
            if ($itemId === false) {
                $pdo->rollBack();
                return false;
            }
            $category = $pdo->prepare(
                "SELECT 1 FROM content_categories WHERE section = 'sanctuary' AND slug = :slug LIMIT 1",
            );
            $category->execute(['slug' => $data['category']]);
            if ($category->fetchColumn() === false) {
                throw new \InvalidArgumentException('The sanctuary category is invalid.');
            }
            $collectionId = null;
            if ($data['collection'] !== null) {
                $collection = $pdo->prepare(
                    "SELECT id FROM collections WHERE section = 'sanctuary' AND slug = :slug LIMIT 1",
                );
                $collection->execute(['slug' => $data['collection']]);
                $value = $collection->fetchColumn();
                if ($value === false) throw new \InvalidArgumentException('The sanctuary collection was not found.');
                $collectionId = (int) $value;
            }
            $update = $pdo->prepare(
                'UPDATE gallery_items SET title = :title, description = :description, tool = :tool, '
                . 'category = :category, collection_id = :collection_id WHERE id = :id',
            );
            $update->execute([
                'title' => $data['title'],
                'description' => $data['description'],
                'tool' => $data['tool'],
                'category' => $data['category'],
                'collection_id' => $collectionId,
                'id' => (int) $itemId,
            ]);
            $audit = $pdo->prepare(
                'INSERT INTO audit_log (actor_id, action, target_type, target_id) '
                . "VALUES (:actor, 'gallery.update', 'gallery_item', :target)",
            );
            $audit->execute(['actor' => $actorId, 'target' => (int) $itemId]);
            $pdo->commit();
            return true;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    /** @return array{items: list<array<string, mixed>>, total: int} */
    public static function search(?string $category, ?string $collection, ?string $mediaType, int $page, int $perPage, string $section = 'gallery'): array
    {
        $where = ["g.status = 'published'", 'g.section = :section'];
        $parameters = ['section' => $section];
        if ($category !== null) {
            $where[] = 'g.category = :category';
            $parameters['category'] = $category;
        }
        if ($collection !== null) {
            $where[] = 'c.slug = :collection';
            $parameters['collection'] = $collection;
        }
        if ($mediaType !== null) {
            $where[] = 'g.media_type = :media_type';
            $parameters['media_type'] = $mediaType;
        }
        $filter = implode(' AND ', $where);
        $count = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM gallery_items g LEFT JOIN collections c ON c.id = g.collection_id WHERE ' . $filter,
        );
        $count->execute($parameters);
        $statement = Connection::pdo()->prepare(
            'SELECT g.public_id, g.title, g.media_type, g.category, g.section, c.slug AS collection_slug, c.title AS collection_title, '
            . 'thumb.mime_type AS thumbnail_mime, '
            . 'media.public_id AS media_id, thumb.public_id AS thumbnail_id, creator.public_id AS creator_id, creator.display_name AS creator_name, '
            . 'g.tool, g.description, g.published_at '
            . 'FROM gallery_items g LEFT JOIN collections c ON c.id = g.collection_id '
            . 'LEFT JOIN media_assets media ON media.id = g.media_id '
            . 'LEFT JOIN media_assets thumb ON thumb.id = g.thumbnail_media_id '
            . 'LEFT JOIN members creator ON creator.id = g.creator_id '
            . 'WHERE ' . $filter . ' ORDER BY g.published_at DESC, g.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($parameters as $name => $value) {
            $statement->bindValue(':' . $name, $value, PDO::PARAM_STR);
        }
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();

        $items = array_map(static fn (array $row): array => [
            'id' => (string) $row['public_id'],
            'title' => (string) $row['title'],
            'type' => (string) $row['media_type'],
            'category' => (string) $row['category'],
            'collection' => (string) ($row['collection_slug'] ?? ''),
            'collectionTitle' => (string) ($row['collection_title'] ?? ''),
            'image' => is_string($row['thumbnail_id']) && str_starts_with((string) $row['thumbnail_mime'], 'image/')
                ? '/api/v1/media/' . $row['thumbnail_id']
                : (is_string($row['media_id']) && $row['media_type'] === 'image' ? '/api/v1/media/' . $row['media_id'] : '/demo/art-anubis.jpg'),
            'mediaUrl' => is_string($row['media_id']) ? '/api/v1/media/' . $row['media_id'] : null,
            'creatorId' => $row['creator_id'] === null ? null : (string) $row['creator_id'],
            'creatorName' => $row['creator_name'] === null ? null : (string) $row['creator_name'],
            'tool' => (string) $row['tool'],
            'description' => (string) $row['description'],
            'createdAt' => (string) ($row['published_at'] ?? ''),
            'section' => (string) $row['section'],
        ], $statement->fetchAll());

        return ['items' => $items, 'total' => (int) $count->fetchColumn()];
    }

    /** @param array<string, mixed> $data */
    public static function create(array $data, int $memberId): array
    {
        $pdo = Connection::pdo();
        $categoryQuery = $pdo->prepare('SELECT 1 FROM content_categories WHERE section = :section AND slug = :slug LIMIT 1');
        $categoryQuery->execute(['section' => $data['section'], 'slug' => $data['category']]);
        if ($categoryQuery->fetchColumn() === false) throw new \InvalidArgumentException('The gallery category is invalid.');
        $media = $pdo->prepare(
            'SELECT id, mime_type FROM media_assets WHERE public_id = :public_id AND owner_id = :owner_id LIMIT 1',
        );
        $media->execute(['public_id' => $data['mediaId'], 'owner_id' => $memberId]);
        $mediaRow = $media->fetch(PDO::FETCH_ASSOC);
        if (!is_array($mediaRow)) {
            throw new \InvalidArgumentException('The file must be uploaded by the current member.');
        }
        $allowedMimeTypes = $data['type'] === 'video'
            ? ['video/mp4', 'video/webm']
            : ['image/jpeg', 'image/webp'];
        if (!in_array($mediaRow['mime_type'], $allowedMimeTypes, true)) {
            throw new \InvalidArgumentException('The uploaded file type does not match the selected creation type.');
        }
        $mediaId = (int) $mediaRow['id'];

        $collectionId = null;
        $collectionTitle = '';
        if ($data['collection'] !== null) {
            $collection = $pdo->prepare('SELECT id, title FROM collections WHERE section = :section AND slug = :slug LIMIT 1');
            $collection->execute(['section' => $data['section'], 'slug' => $data['collection']]);
            $value = $collection->fetch();
            if (!is_array($value)) {
                throw new \InvalidArgumentException('The gallery collection was not found.');
            }
            $collectionId = (int) $value['id'];
            $collectionTitle = (string) $value['title'];
        }

        $insert = $pdo->prepare(
            'INSERT INTO gallery_items '
            . '(public_id, title, media_type, category, section, collection_id, media_id, thumbnail_media_id, creator_id, tool, description, status, published_at) '
            . "VALUES (:public_id, :title, :media_type, :category, :section, :collection_id, :media_id, :thumbnail_id, :creator_id, :tool, :description, 'pending', NULL)",
        );
        $publicId = Ulid::generate();
        $insert->execute([
            'public_id' => $publicId,
            'title' => $data['title'],
            'media_type' => $data['type'],
            'category' => $data['category'],
            'section' => $data['section'],
            'collection_id' => $collectionId,
            'media_id' => (int) $mediaId,
            'thumbnail_id' => (int) $mediaId,
            'creator_id' => $memberId,
            'tool' => $data['tool'],
            'description' => $data['description'],
        ]);

        return ['id' => $publicId, 'title' => $data['title'], 'type' => $data['type'],
            'category' => $data['category'], 'collection' => $data['collection'] ?? '', 'collectionTitle' => $collectionTitle,
            'image' => $data['type'] === 'image' ? '/api/v1/media/' . $data['mediaId'] : '/demo/art-anubis.jpg',
            'mediaUrl' => '/api/v1/media/' . $data['mediaId'], 'creatorId' => (string) $data['creatorPublicId'],
            'tool' => $data['tool'], 'description' => $data['description'], 'createdAt' => gmdate('Y-m-d'),
            'section' => $data['section'], 'status' => 'pending'];
    }

    /** @return list<array<string, mixed>> */
    public static function pending(string $section): array
    {
        $query = Connection::pdo()->prepare(
            "SELECT g.public_id, g.title, g.media_type, g.category, g.tool, g.description, g.created_at, "
            . "g.section, media.public_id AS media_id, creator.public_id AS creator_id, creator.display_name AS creator_name "
            . "FROM gallery_items g LEFT JOIN media_assets media ON media.id = g.media_id "
            . "LEFT JOIN members creator ON creator.id = g.creator_id "
            . "WHERE g.status = 'pending' AND g.section = :section ORDER BY g.created_at ASC, g.id ASC",
        );
        $query->execute(['section' => $section]);
        return array_map(static fn (array $row): array => [
            'id' => (string) $row['public_id'],
            'title' => (string) $row['title'],
            'type' => (string) $row['media_type'],
            'category' => (string) $row['category'],
            'collection' => '',
            'image' => $row['media_type'] === 'image' && is_string($row['media_id']) ? '/api/v1/media/' . $row['media_id'] : '/demo/art-anubis.jpg',
            'mediaUrl' => is_string($row['media_id']) ? '/api/v1/media/' . $row['media_id'] : null,
            'creatorId' => is_string($row['creator_id']) ? (string) $row['creator_id'] : '',
            'creatorName' => is_string($row['creator_name']) ? (string) $row['creator_name'] : '',
            'tool' => (string) $row['tool'],
            'description' => (string) $row['description'],
            'createdAt' => (string) $row['created_at'],
            'section' => (string) $row['section'],
            'status' => 'pending',
        ], $query->fetchAll(PDO::FETCH_ASSOC));
    }

    public static function moderate(string $publicId, int $actorId, string $action): string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare("SELECT id, status FROM gallery_items WHERE public_id = :id FOR UPDATE");
            $query->execute(['id' => $publicId]);
            $row = $query->fetch(PDO::FETCH_ASSOC);
            if (!is_array($row)) {
                $pdo->rollBack();
                return 'not_found';
            }
            if ($row['status'] !== 'pending') {
                $pdo->rollBack();
                return 'not_pending';
            }
            $status = $action === 'approve' ? 'published' : 'removed';
            $update = $pdo->prepare('UPDATE gallery_items SET status = :status, published_at = :published_at WHERE id = :id');
            $update->execute([
                'status' => $status,
                'published_at' => $action === 'approve' ? gmdate('Y-m-d') : null,
                'id' => (int) $row['id'],
            ]);
            $audit = $pdo->prepare(
                'INSERT INTO audit_log (actor_id, action, target_type, target_id) VALUES (:actor, :action, \'gallery_item\', :target)',
            );
            $audit->execute(['actor' => $actorId, 'action' => 'gallery.' . $action, 'target' => (int) $row['id']]);
            $pdo->commit();
            return $status;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    /** @return 'not_found'|'forbidden'|'deleted' */
    public static function remove(string $publicId, int $memberId, string $role): string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare('SELECT id, creator_id, status FROM gallery_items WHERE public_id = :id FOR UPDATE');
            $query->execute(['id' => $publicId]);
            $item = $query->fetch();
            if (!is_array($item)) {
                $pdo->rollBack();
                return 'not_found';
            }
            if ((int) ($item['creator_id'] ?? 0) !== $memberId && !in_array($role, ['admin', 'ellene'], true)) {
                $pdo->rollBack();
                return 'forbidden';
            }
            if ($item['status'] !== 'removed') {
                $update = $pdo->prepare("UPDATE gallery_items SET status = 'removed' WHERE id = :id");
                $update->execute(['id' => $item['id']]);
                $audit = $pdo->prepare(
                    'INSERT INTO audit_log (actor_id, action, target_type, target_id) '
                    . "VALUES (:actor, 'gallery.remove', 'gallery_item', :target)",
                );
                $audit->execute(['actor' => $memberId, 'target' => $item['id']]);
            }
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
