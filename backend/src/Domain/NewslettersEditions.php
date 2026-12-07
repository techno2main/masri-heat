<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait NewslettersEditions
{
    /** @return array{editions: list<array<string, mixed>>, subscribers: int} */
    public static function published(): array
    {
        $pdo = Connection::pdo();
        $query = $pdo->query(
            "SELECT n.public_id, n.issue, n.title, n.subtitle, n.published_on, n.reading_minutes, "
            . 'cover.public_id AS cover_id, author.public_id AS author_id '
            . 'FROM newsletters n LEFT JOIN media_assets cover ON cover.id = n.cover_media_id '
            . 'LEFT JOIN members author ON author.id = n.author_id '
            . "WHERE n.status = 'published' ORDER BY n.published_on DESC, n.issue DESC",
        );
        $count = $pdo->query('SELECT COUNT(*) FROM newsletter_subscriptions WHERE unsubscribed_at IS NULL');

        return [
            'editions' => array_map([self::class, 'editionDto'], $query->fetchAll()),
            'subscribers' => (int) $count->fetchColumn(),
        ];
    }

/** Returns only an edition that is published. */
    public static function find(string $publicId): ?array
    {
        $query = Connection::pdo()->prepare(
            "SELECT n.id, n.public_id, n.issue, n.title, n.subtitle, n.published_on, n.reading_minutes, "
            . 'cover.public_id AS cover_id, author.public_id AS author_id '
            . 'FROM newsletters n LEFT JOIN media_assets cover ON cover.id = n.cover_media_id '
            . 'LEFT JOIN members author ON author.id = n.author_id '
            . "WHERE n.public_id = :public_id AND n.status = 'published' LIMIT 1",
        );
        $query->execute(['public_id' => $publicId]);
        $row = $query->fetch();
        if (!is_array($row)) {
            return null;
        }

        $edition = self::editionDto($row);
        $edition['blocks'] = self::blocks((int) $row['id']);
        return $edition;
    }

/** @return array<string, mixed>|null */
    public static function editable(string $publicId): ?array
    {
        $query = Connection::pdo()->prepare(
            'SELECT n.public_id, n.slug, n.issue, n.title, n.subtitle, n.published_on, n.reading_minutes, '
            . 'n.status, cover.public_id AS cover_id FROM newsletters n '
            . 'LEFT JOIN media_assets cover ON cover.id = n.cover_media_id WHERE n.public_id = :public_id LIMIT 1',
        );
        $query->execute(['public_id' => $publicId]);
        $row = $query->fetch();
        if (!is_array($row)) {
            return null;
        }

        return [
            'id' => (string) $row['public_id'],
            'slug' => (string) $row['slug'],
            'issue' => (int) $row['issue'],
            'title' => (string) $row['title'],
            'subtitle' => (string) $row['subtitle'],
            'publishedOn' => (string) $row['published_on'],
            'readingMinutes' => (int) $row['reading_minutes'],
            'status' => (string) $row['status'],
            'coverMediaId' => $row['cover_id'] === null ? null : (string) $row['cover_id'],
            'blocks' => self::blocksByPublicId((string) $row['public_id']),
        ];
    }

/**
     * @param array<string, mixed> $data
     * @param list<array<string, mixed>>|null $blocks Null means preserve blocks during PATCH.
     * @return array<string, mixed>
     */
    public static function save(?string $publicId, array $data, ?array $blocks, int $authorId): array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $coverMediaId = self::mediaId($pdo, $data['coverMediaId'] ?? null);
            if ($publicId === null) {
                $publicId = (string) ($data['id'] ?? 'papyrus-' . $data['issue']);
                $slug = (string) ($data['slug'] ?? $publicId);
                $insert = $pdo->prepare(
                    'INSERT INTO newsletters '
                    . '(public_id, slug, issue, title, subtitle, cover_media_id, reading_minutes, author_id, published_on, status) '
                    . 'VALUES (:public_id, :slug, :issue, :title, :subtitle, :cover_id, :minutes, :author_id, :published_on, :status)',
                );
                $insert->execute([
                    'public_id' => $publicId,
                    'slug' => $slug,
                    'issue' => $data['issue'],
                    'title' => $data['title'],
                    'subtitle' => $data['subtitle'],
                    'cover_id' => $coverMediaId,
                    'minutes' => $data['readingMinutes'],
                    'author_id' => $authorId,
                    'published_on' => $data['publishedOn'],
                    'status' => $data['status'],
                ]);
                $newsletterId = (int) $pdo->lastInsertId();
            } else {
                $lock = $pdo->prepare('SELECT id FROM newsletters WHERE public_id = :public_id FOR UPDATE');
                $lock->execute(['public_id' => $publicId]);
                $value = $lock->fetchColumn();
                if ($value === false) {
                    $pdo->rollBack();
                    return [];
                }
                $newsletterId = (int) $value;
                $update = $pdo->prepare(
                    'UPDATE newsletters SET slug = :slug, issue = :issue, title = :title, subtitle = :subtitle, '
                    . 'cover_media_id = :cover_id, reading_minutes = :minutes, published_on = :published_on, status = :status '
                    . 'WHERE id = :id',
                );
                $update->execute([
                    'slug' => $data['slug'],
                    'issue' => $data['issue'],
                    'title' => $data['title'],
                    'subtitle' => $data['subtitle'],
                    'cover_id' => $coverMediaId,
                    'minutes' => $data['readingMinutes'],
                    'published_on' => $data['publishedOn'],
                    'status' => $data['status'],
                    'id' => $newsletterId,
                ]);
            }

            if ($blocks !== null) {
                $delete = $pdo->prepare('DELETE FROM newsletter_blocks WHERE newsletter_id = :id');
                $delete->execute(['id' => $newsletterId]);
                self::insertBlocks($pdo, $newsletterId, $blocks);
            }
            $pdo->commit();

            return self::editable($publicId) ?? [];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
    }

}
