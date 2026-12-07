<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait GalleryTaxonomy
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

}
