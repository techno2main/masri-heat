<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait NewslettersNewsletterBlocks
{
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
