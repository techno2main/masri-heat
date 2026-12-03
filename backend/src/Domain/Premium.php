<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Premium
{
    /** @return list<array<string, mixed>> */
    public static function published(): array
    {
        return self::fetch(true);
    }

    /** @return list<array<string, mixed>> */
    public static function manageable(): array
    {
        return self::fetch(false);
    }

    /** @param array<string, mixed> $data
     *  @return array<string, mixed>
     */
    public static function save(?string $publicId, array $data, int $actorId): array
    {
        $pdo = Connection::pdo();
        $kind = match ($data['rubric']) {
            'announcements' => 'announcement',
            'behind_the_scenes' => 'bts',
            'creations' => 'creation',
            default => throw new \InvalidArgumentException('The content rubric is invalid.'),
        };
        $resolveMedia = static function (?string $id) use ($pdo): ?int {
            if ($id === null) return null;
            $query = $pdo->prepare('SELECT id FROM media_assets WHERE public_id = :public_id LIMIT 1');
            $query->execute(['public_id' => $id]);
            $mediaId = $query->fetchColumn();
            if ($mediaId === false) throw new \InvalidArgumentException('A selected media file was not found.');
            return (int) $mediaId;
        };
        $mediaId = $resolveMedia($data['mediaId'] ?? null);
        $assetId = $resolveMedia($data['assetId'] ?? null);

        $pdo->beginTransaction();
        try {
            $isNew = $publicId === null;
            $publicId ??= Ulid::generate();
            if ($isNew) {
                $query = $pdo->prepare(
                    'INSERT INTO premium_items (public_id, kind, title, description, media_id, asset_id, duration_seconds, status, published_at) '
                    . 'VALUES (:public_id, :kind, :title, :description, :media_id, :asset_id, :duration, :status, :published_at)',
                );
                $query->execute([
                    'public_id' => $publicId,
                    'kind' => $kind,
                    'title' => $data['title'],
                    'description' => $data['description'],
                    'media_id' => $mediaId,
                    'asset_id' => $assetId,
                    'duration' => $data['durationSeconds'],
                    'status' => $data['status'],
                    'published_at' => $data['status'] === 'published' ? gmdate('Y-m-d') : null,
                ]);
            } else {
                $query = $pdo->prepare(
                    'UPDATE premium_items SET kind = :kind, title = :title, description = :description, '
                    . 'media_id = :media_id, asset_id = :asset_id, duration_seconds = :duration, status = :status, '
                    . "published_at = CASE WHEN :publish_status = 'published' THEN COALESCE(published_at, CURRENT_DATE) ELSE published_at END "
                    . 'WHERE public_id = :public_id',
                );
                $query->execute([
                    'kind' => $kind,
                    'title' => $data['title'],
                    'description' => $data['description'],
                    'media_id' => $mediaId,
                    'asset_id' => $assetId,
                    'duration' => $data['durationSeconds'],
                    'status' => $data['status'],
                    'publish_status' => $data['status'],
                    'public_id' => $publicId,
                ]);
                $exists = $pdo->prepare('SELECT id FROM premium_items WHERE public_id = :public_id LIMIT 1');
                $exists->execute(['public_id' => $publicId]);
                if ($exists->fetchColumn() === false) {
                    $pdo->rollBack();
                    return [];
                }
            }

            $audit = $pdo->prepare(
                'INSERT INTO audit_log (actor_id, action, target_type, target_id) '
                . "SELECT :actor_id, :action, 'premium_item', id FROM premium_items WHERE public_id = :public_id",
            );
            $audit->execute([
                'actor_id' => $actorId,
                'action' => $isNew ? 'premium_item.create' : 'premium_item.update',
                'public_id' => $publicId,
            ]);
            $pdo->commit();

            foreach (self::manageable() as $item) {
                if ($item['id'] === $publicId) return $item;
            }
            return [];
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
    }

    /** @return list<array<string, mixed>> */
    private static function fetch(bool $publishedOnly): array
    {
        $where = $publishedOnly ? "WHERE p.status = 'published' " : '';
        $query = Connection::pdo()->query(
            "SELECT p.public_id, p.kind, p.title, p.description, p.duration_seconds, p.status, "
            . "cover.public_id AS cover_id, cover.mime_type AS cover_mime, "
            . "asset.public_id AS asset_id, asset.mime_type AS asset_mime "
            . "FROM premium_items p "
            . 'LEFT JOIN media_assets cover ON cover.id = p.media_id '
            . "LEFT JOIN media_assets asset ON asset.id = p.asset_id "
            . $where . 'ORDER BY p.published_at DESC, p.id DESC',
        );

        return array_map(static function (array $row): array {
            $item = [
                'id' => (string) $row['public_id'],
                'title' => (string) $row['title'],
                'kind' => (string) $row['kind'],
                'rubric' => match ((string) $row['kind']) {
                    'announcement' => 'announcements',
                    'bts' => 'behind_the_scenes',
                    'creation', 'collection', 'video' => 'creations',
                    default => 'creations',
                },
                'mediaType' => str_starts_with((string) ($row['asset_mime'] ?? $row['cover_mime'] ?? ''), 'video/')
                    ? 'video'
                    : 'image',
                'image' => is_string($row['cover_id'])
                    ? '/api/v1/media/' . $row['cover_id']
                    : '/demo/sanctuary.jpg',
                'description' => (string) $row['description'],
                'mediaId' => is_string($row['cover_id']) ? $row['cover_id'] : null,
                'assetId' => is_string($row['asset_id']) ? $row['asset_id'] : null,
                'status' => (string) $row['status'],
            ];
            if ($row['duration_seconds'] !== null) {
                $seconds = (int) $row['duration_seconds'];
                $item['duration'] = sprintf('%02d:%02d', intdiv($seconds, 60), $seconds % 60);
            }
            if (is_string($row['asset_id'])) {
                $item['assetUrl'] = '/api/v1/media/' . $row['asset_id'];
                $item['mediaUrl'] = '/api/v1/media/' . $row['asset_id'];
            }
            return $item;
        }, $query->fetchAll(PDO::FETCH_ASSOC));
    }
}
