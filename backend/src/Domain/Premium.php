<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use PDO;

final class Premium
{
    /** @return list<array<string, mixed>> */
    public static function published(): array
    {
        $query = Connection::pdo()->query(
            "SELECT p.public_id, p.kind, p.title, p.description, p.duration_seconds, "
            . "cover.public_id AS cover_id, asset.public_id AS asset_id "
            . "FROM premium_items p "
            . 'LEFT JOIN media_assets cover ON cover.id = p.media_id '
            . "LEFT JOIN media_assets asset ON asset.id = p.asset_id "
            . "WHERE p.status = 'published' ORDER BY p.published_at DESC, p.id DESC",
        );

        return array_map(static function (array $row): array {
            $item = [
                'id' => (string) $row['public_id'],
                'title' => (string) $row['title'],
                'kind' => (string) $row['kind'],
                'image' => is_string($row['cover_id'])
                    ? '/api/v1/media/' . $row['cover_id']
                    : '/demo/sanctuary.jpg',
                'description' => (string) $row['description'],
            ];
            if ($row['duration_seconds'] !== null) {
                $seconds = (int) $row['duration_seconds'];
                $item['duration'] = sprintf('%02d:%02d', intdiv($seconds, 60), $seconds % 60);
            }
            // The private media route enforces authentication; this URL is only included
            // in this Premium-only response and never in public/demo data.
            if (is_string($row['asset_id'])) {
                $item['assetUrl'] = '/api/v1/media/' . $row['asset_id'];
            }
            return $item;
        }, $query->fetchAll(PDO::FETCH_ASSOC));
    }
}
