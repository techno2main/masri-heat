<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait GalleryGalleryModeration
{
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
