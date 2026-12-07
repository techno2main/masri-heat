<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederGallerySeeds
{
    /** @param list<array<string, mixed>> $items */
    private function seedGallery(array $items): int
    {
        $statement = $this->pdo->prepare(
            'INSERT INTO gallery_items '
            . '(public_id, title, media_type, category, collection_id, media_id, thumbnail_media_id, creator_id, tool, description, status, published_at) '
            . 'VALUES (:public_id, :title, :media_type, :category, :collection_id, :media_id, :thumbnail_media_id, :creator_id, :tool, :description, \'published\', :published_at) '
            . 'ON DUPLICATE KEY UPDATE title = VALUES(title), media_type = VALUES(media_type), category = VALUES(category), '
            . 'collection_id = VALUES(collection_id), media_id = VALUES(media_id), thumbnail_media_id = VALUES(thumbnail_media_id), '
            . 'creator_id = VALUES(creator_id), tool = VALUES(tool), description = VALUES(description), status = VALUES(status), published_at = VALUES(published_at)',
        );
        foreach ($items as $item) {
            $collection = $this->text($item, 'collection');
            if (!isset($this->collectionIds[$collection])) {
                throw new RuntimeException('Unknown demo gallery collection: ' . $collection);
            }
            $statement->execute([
                'public_id' => $this->demoId($this->text($item, 'id')),
                'title' => $this->text($item, 'title'),
                'media_type' => $this->text($item, 'type'),
                'category' => $this->text($item, 'category'),
                'collection_id' => $this->collectionIds[$collection],
                'media_id' => $this->optionalMediaId($item['image'] ?? null),
                'thumbnail_media_id' => $this->optionalMediaId($item['image'] ?? null),
                'creator_id' => $this->memberId($item, 'creatorId'),
                'tool' => $this->text($item, 'tool'),
                'description' => $this->text($item, 'description'),
                'published_at' => $this->date($item, 'createdAt'),
            ]);
        }
        return count($items);
    }

/** @param list<array<string, mixed>> $items */
    private function seedPremium(array $items): int
    {
        $statement = $this->pdo->prepare(
            'INSERT INTO premium_items (public_id, kind, title, description, media_id, duration_seconds, status, published_at) '
            . 'VALUES (:public_id, :kind, :title, :description, :media_id, :duration_seconds, \'published\', :published_at) '
            . 'ON DUPLICATE KEY UPDATE kind = VALUES(kind), title = VALUES(title), description = VALUES(description), '
            . 'media_id = VALUES(media_id), duration_seconds = VALUES(duration_seconds), status = VALUES(status), published_at = VALUES(published_at)',
        );
        foreach ($items as $item) {
            $statement->execute([
                'public_id' => $this->demoId($this->text($item, 'id')),
                'kind' => $this->text($item, 'kind'),
                'title' => $this->text($item, 'title'),
                'description' => $this->text($item, 'description'),
                'media_id' => $this->optionalMediaId($item['image'] ?? null),
                'duration_seconds' => $this->durationSeconds($item['duration'] ?? null),
                'published_at' => gmdate('Y-m-d'),
            ]);
        }
        return count($items);
    }

}
