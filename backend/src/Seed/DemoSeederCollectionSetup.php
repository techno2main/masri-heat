<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederCollectionSetup
{
private function ensureCollections(): void
    {
        $expected = [
            'Digital Pantheon' => ['digital-pantheon', 'Dieux et déesses réinterprétés à l’ère du signal.', 10],
            'Cities of Tomorrow' => ['cities-of-tomorrow', 'Architectures impossibles, temples et nécropoles.', 20],
            'Sacred Objects' => ['sacred-objects', 'Amulettes, scarabées et portes scellées.', 30],
        ];
        $find = $this->pdo->prepare('SELECT id FROM collections WHERE slug = :slug LIMIT 1');
        $insert = $this->pdo->prepare(
            'INSERT INTO collections (slug, title, description, sort_order) '
            . 'VALUES (:slug, :title, :description, :sort_order)',
        );
        foreach ($expected as $title => [$slug, $description, $sortOrder]) {
            $find->execute(['slug' => $slug]);
            $id = $find->fetchColumn();
            if ($id === false) {
                $insert->execute([
                    'slug' => $slug,
                    'title' => $title,
                    'description' => $description,
                    'sort_order' => $sortOrder,
                ]);
                $id = $this->pdo->lastInsertId();
            }
            $this->collectionIds[$title] = (int) $id;
        }
    }

/** @param array<string, mixed> $mock */
    private function deleteExistingDemoRows(array $mock): void
    {
        $deletes = [
            'newsletters' => $mock['NEWSLETTERS'],
            'notifications' => $mock['NOTIFICATIONS'],
            'products' => $mock['PRODUCTS'],
            'premium_items' => $mock['PREMIUM'],
            'gallery_items' => $mock['GALLERY'],
            'polls' => $mock['POLLS'],
            'events' => $mock['EVENTS'],
            'announcements' => $mock['ANNOUNCEMENTS'],
            'posts' => $mock['POSTS'],
        ];
        foreach ($deletes as $table => $items) {
            $publicIds = array_map(fn (array $item): string => $this->demoId($this->text($item, 'id')), $items);
            $this->deletePublicIds($table, $publicIds);
        }
    }

/** @param list<string> $publicIds */
    private function deletePublicIds(string $table, array $publicIds): void
    {
        if ($publicIds === []) {
            return;
        }
        $allowedTables = [
            'newsletters', 'notifications', 'products', 'premium_items', 'gallery_items',
            'polls', 'events', 'announcements', 'posts',
        ];
        if (!in_array($table, $allowedTables, true)) {
            throw new RuntimeException('Refusing to delete from an unapproved seed table.');
        }
        $placeholders = implode(', ', array_fill(0, count($publicIds), '?'));
        $statement = $this->pdo->prepare('DELETE FROM ' . $table . ' WHERE public_id IN (' . $placeholders . ')');
        $statement->execute($publicIds);
    }

}
