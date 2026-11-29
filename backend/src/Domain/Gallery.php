<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Gallery
{
    private const CATEGORIES = ['deities', 'architecture', 'artifacts', 'portraits'];

    /** @return list<array<string, mixed>> */
    public static function collections(): array
    {
        $query = Connection::pdo()->query(
            'SELECT slug, title, description FROM collections ORDER BY sort_order, id',
        );
        return array_map(static fn (array $row): array => [
            'id' => (string) $row['slug'],
            'title' => (string) $row['title'],
            'description' => (string) $row['description'],
        ], $query->fetchAll());
    }

    /** @return array{items: list<array<string, mixed>>, total: int} */
    public static function search(?string $category, ?string $collection, ?string $mediaType, int $page, int $perPage): array
    {
        $where = ["g.status = 'published'"];
        $parameters = [];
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
            'SELECT g.public_id, g.title, g.media_type, g.category, c.title AS collection_title, '
            . 'media.public_id AS media_id, thumb.public_id AS thumbnail_id, creator.public_id AS creator_id, '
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
            'collection' => (string) ($row['collection_title'] ?? ''),
            'image' => is_string($row['thumbnail_id'])
                ? '/api/v1/media/' . $row['thumbnail_id']
                : (is_string($row['media_id']) ? '/api/v1/media/' . $row['media_id'] : '/demo/art-anubis.jpg'),
            'creatorId' => $row['creator_id'] === null ? null : (string) $row['creator_id'],
            'tool' => (string) $row['tool'],
            'description' => (string) $row['description'],
            'createdAt' => (string) ($row['published_at'] ?? ''),
        ], $statement->fetchAll());

        return ['items' => $items, 'total' => (int) $count->fetchColumn()];
    }

    /** @param array<string, mixed> $data */
    public static function create(array $data, int $memberId): array
    {
        if (!in_array($data['category'], self::CATEGORIES, true)) {
            throw new \InvalidArgumentException('The gallery category is invalid.');
        }
        $pdo = Connection::pdo();
        $media = $pdo->prepare(
            'SELECT id FROM media_assets WHERE public_id = :public_id AND owner_id = :owner_id LIMIT 1',
        );
        $media->execute(['public_id' => $data['mediaId'], 'owner_id' => $memberId]);
        $mediaId = $media->fetchColumn();
        if ($mediaId === false) {
            throw new \InvalidArgumentException('The image must be uploaded by the current member.');
        }

        $collectionId = null;
        $collectionTitle = '';
        if ($data['collection'] !== null) {
            $collection = $pdo->prepare('SELECT id, title FROM collections WHERE slug = :slug LIMIT 1');
            $collection->execute(['slug' => $data['collection']]);
            $value = $collection->fetch();
            if (!is_array($value)) {
                throw new \InvalidArgumentException('The gallery collection was not found.');
            }
            $collectionId = (int) $value['id'];
            $collectionTitle = (string) $value['title'];
        }

        $insert = $pdo->prepare(
            'INSERT INTO gallery_items '
            . '(public_id, title, media_type, category, collection_id, media_id, thumbnail_media_id, creator_id, tool, description, status, published_at) '
            . "VALUES (:public_id, :title, :media_type, :category, :collection_id, :media_id, :thumbnail_id, :creator_id, :tool, :description, 'published', UTC_DATE())",
        );
        $publicId = Ulid::generate();
        $insert->execute([
            'public_id' => $publicId,
            'title' => $data['title'],
            'media_type' => $data['type'],
            'category' => $data['category'],
            'collection_id' => $collectionId,
            'media_id' => (int) $mediaId,
            'thumbnail_id' => (int) $mediaId,
            'creator_id' => $memberId,
            'tool' => $data['tool'],
            'description' => $data['description'],
        ]);

        return ['id' => $publicId, 'title' => $data['title'], 'type' => $data['type'],
            'category' => $data['category'], 'collection' => $collectionTitle,
            'image' => '/api/v1/media/' . $data['mediaId'], 'creatorId' => (string) $data['creatorPublicId'],
            'tool' => $data['tool'], 'description' => $data['description'], 'createdAt' => gmdate('Y-m-d')];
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
