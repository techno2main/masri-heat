<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Newsletters
{
    private const LINK_PATHS = [
        '/wall', '/members', '/events', '/ellene', '/sanctuary',
        '/gallery', '/oracle', '/shop', '/membership',
    ];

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

    public static function isSubscribed(int $memberId): bool
    {
        $query = Connection::pdo()->prepare(
            'SELECT 1 FROM newsletter_subscriptions WHERE member_id = :member_id AND unsubscribed_at IS NULL LIMIT 1',
        );
        $query->execute(['member_id' => $memberId]);
        return $query->fetchColumn() !== false;
    }

    public static function subscribe(int $memberId): bool
    {
        $query = Connection::pdo()->prepare(
            'INSERT INTO newsletter_subscriptions (member_id, source, subscribed_at, unsubscribed_at) '
            . 'VALUES (:member_id, \'account\', UTC_TIMESTAMP(), NULL) '
            . 'ON DUPLICATE KEY UPDATE '
            . 'subscribed_at = IF(unsubscribed_at IS NULL, subscribed_at, UTC_TIMESTAMP()), unsubscribed_at = NULL',
        );
        $query->execute(['member_id' => $memberId]);
        return true;
    }

    public static function unsubscribe(int $memberId): bool
    {
        $query = Connection::pdo()->prepare(
            'UPDATE newsletter_subscriptions SET unsubscribed_at = UTC_TIMESTAMP() '
            . 'WHERE member_id = :member_id AND unsubscribed_at IS NULL',
        );
        $query->execute(['member_id' => $memberId]);
        return self::isSubscribed($memberId);
    }

    /** @param array<string, mixed> $row */
    private static function editionDto(array $row): array
    {
        return [
            'id' => (string) $row['public_id'],
            'issue' => (int) $row['issue'],
            'title' => (string) $row['title'],
            'subtitle' => (string) $row['subtitle'],
            'date' => (string) $row['published_on'],
            'cover' => is_string($row['cover_id']) ? '/api/v1/media/' . $row['cover_id'] : '/demo/sanctuary.jpg',
            'readingMinutes' => (int) $row['reading_minutes'],
            'authorId' => $row['author_id'] === null ? '' : (string) $row['author_id'],
        ];
    }

    /** @return list<array<string, mixed>> */
    private static function blocksByPublicId(string $publicId): array
    {
        $query = Connection::pdo()->prepare('SELECT id FROM newsletters WHERE public_id = :id');
        $query->execute(['id' => $publicId]);
        $newsletterId = $query->fetchColumn();
        return $newsletterId === false ? [] : self::blocks((int) $newsletterId);
    }

    /** @return list<array<string, mixed>> */
    private static function blocks(int $newsletterId): array
    {
        $query = Connection::pdo()->prepare(
            'SELECT b.kind, b.body, b.author, media.public_id AS media_id, b.caption, b.list_title, b.items, b.link_label, b.link_path '
            . 'FROM newsletter_blocks b LEFT JOIN media_assets media ON media.id = b.media_id '
            . 'WHERE b.newsletter_id = :newsletter_id ORDER BY b.position, b.id',
        );
        $query->execute(['newsletter_id' => $newsletterId]);
        $result = [];
        foreach ($query->fetchAll() as $row) {
            $kind = (string) $row['kind'];
            if (in_array($kind, ['intro', 'heading', 'paragraph'], true)) {
                $result[] = ['kind' => $kind, 'text' => (string) $row['body']];
            } elseif ($kind === 'quote') {
                $block = ['kind' => 'quote', 'text' => (string) $row['body']];
                if ($row['author'] !== null) {
                    $block['author'] = (string) $row['author'];
                }
                $result[] = $block;
            } elseif ($kind === 'image') {
                $block = [
                    'kind' => 'image',
                    'src' => is_string($row['media_id']) ? '/api/v1/media/' . $row['media_id'] : '/demo/sanctuary.jpg',
                ];
                if ($row['caption'] !== null) {
                    $block['caption'] = (string) $row['caption'];
                }
                $result[] = $block;
            } elseif ($kind === 'list') {
                $items = json_decode((string) $row['items'], true);
                $block = ['kind' => 'list', 'items' => is_array($items) ? array_values($items) : []];
                if ($row['list_title'] !== null) {
                    $block['title'] = (string) $row['list_title'];
                }
                $result[] = $block;
            } elseif ($kind === 'link') {
                $result[] = ['kind' => 'link', 'label' => (string) $row['link_label'], 'to' => (string) $row['link_path']];
            }
        }
        return $result;
    }

    /** @param list<array<string, mixed>> $blocks */
    private static function insertBlocks(PDO $pdo, int $newsletterId, array $blocks): void
    {
        $insert = $pdo->prepare(
            'INSERT INTO newsletter_blocks '
            . '(newsletter_id, position, kind, body, author, media_id, caption, list_title, items, link_label, link_path) '
            . 'VALUES (:newsletter_id, :position, :kind, :body, :author, :media_id, :caption, :list_title, :items, :link_label, :link_path)',
        );
        foreach ($blocks as $position => $block) {
            $kind = (string) $block['kind'];
            $mediaId = $kind === 'image' ? self::mediaId($pdo, $block['mediaId'] ?? null) : null;
            $insert->execute([
                'newsletter_id' => $newsletterId,
                'position' => $position + 1,
                'kind' => $kind,
                'body' => $block['text'] ?? null,
                'author' => $block['author'] ?? null,
                'media_id' => $mediaId,
                'caption' => $block['caption'] ?? null,
                'list_title' => $block['title'] ?? null,
                'items' => isset($block['items']) ? json_encode($block['items'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) : null,
                'link_label' => $block['label'] ?? null,
                'link_path' => $block['to'] ?? null,
            ]);
        }
    }

    private static function mediaId(PDO $pdo, mixed $publicId): ?int
    {
        if ($publicId === null) {
            return null;
        }
        $query = $pdo->prepare('SELECT id FROM media_assets WHERE public_id = :public_id LIMIT 1');
        $query->execute(['public_id' => $publicId]);
        $value = $query->fetchColumn();
        if ($value === false) {
            throw new \InvalidArgumentException('The referenced media was not found.');
        }
        return (int) $value;
    }
}
