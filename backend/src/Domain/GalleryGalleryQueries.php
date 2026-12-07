<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait GalleryGalleryQueries
{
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

}
