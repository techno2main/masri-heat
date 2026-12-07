<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederCommerceSeeds
{
    /** @param list<array<string, mixed>> $items */
    private function seedProducts(array $items): int
    {
        $checkSlug = $this->pdo->prepare('SELECT public_id FROM products WHERE slug = :slug LIMIT 1');
        $statement = $this->pdo->prepare(
            'INSERT INTO products '
            . '(public_id, slug, name, category, is_digital, price, currency, media_id, description, is_featured, stock_quantity, status) '
            . 'VALUES (:public_id, :slug, :name, :category, :is_digital, :price, \'USD\', :media_id, :description, :is_featured, NULL, \'active\') '
            . 'ON DUPLICATE KEY UPDATE slug = VALUES(slug), name = VALUES(name), category = VALUES(category), '
            . 'is_digital = VALUES(is_digital), price = VALUES(price), currency = VALUES(currency), media_id = VALUES(media_id), '
            . 'description = VALUES(description), is_featured = VALUES(is_featured), stock_quantity = VALUES(stock_quantity), status = VALUES(status)',
        );
        foreach ($items as $item) {
            $publicId = $this->demoId($this->text($item, 'id'));
            $slug = 'demo-' . $this->slug($this->text($item, 'name'));
            $checkSlug->execute(['slug' => $slug]);
            $existingPublicId = $checkSlug->fetchColumn();
            if ($existingPublicId !== false && $existingPublicId !== $publicId) {
                throw new RuntimeException('The demo product slug is already used by another product: ' . $slug);
            }
            $statement->execute([
                'public_id' => $publicId,
                'slug' => $slug,
                'name' => $this->text($item, 'name'),
                'category' => $this->text($item, 'category'),
                'is_digital' => !empty($item['digital']) ? 1 : 0,
                'price' => number_format((float) ($item['price'] ?? 0), 2, '.', ''),
                'media_id' => $this->optionalMediaId($item['image'] ?? null),
                'description' => $this->text($item, 'description'),
                'is_featured' => !empty($item['featured']) ? 1 : 0,
            ]);
        }
        return count($items);
    }

/** @param list<array<string, mixed>> $items */
    private function seedNewsletters(array $items): int
    {
        $checkIssue = $this->pdo->prepare(
            'SELECT public_id FROM newsletters WHERE (slug = :slug OR issue = :issue) AND public_id <> :public_id LIMIT 1',
        );
        $newsletterInsert = $this->pdo->prepare(
            'INSERT INTO newsletters '
            . '(public_id, slug, issue, title, subtitle, cover_media_id, reading_minutes, author_id, published_on, status) '
            . 'VALUES (:public_id, :slug, :issue, :title, :subtitle, :cover_media_id, :reading_minutes, :author_id, :published_on, \'published\') '
            . 'ON DUPLICATE KEY UPDATE slug = VALUES(slug), issue = VALUES(issue), title = VALUES(title), subtitle = VALUES(subtitle), '
            . 'cover_media_id = VALUES(cover_media_id), reading_minutes = VALUES(reading_minutes), author_id = VALUES(author_id), '
            . 'published_on = VALUES(published_on), status = VALUES(status)',
        );
        $newsletterFind = $this->pdo->prepare('SELECT id FROM newsletters WHERE public_id = :public_id');
        $blockInsert = $this->pdo->prepare(
            'INSERT INTO newsletter_blocks '
            . '(newsletter_id, position, kind, body, author, media_id, caption, list_title, items, link_label, link_path) '
            . 'VALUES (:newsletter_id, :position, :kind, :body, :author, :media_id, :caption, :list_title, :items, :link_label, :link_path) '
            . 'ON DUPLICATE KEY UPDATE kind = VALUES(kind), body = VALUES(body), author = VALUES(author), '
            . 'media_id = VALUES(media_id), caption = VALUES(caption), list_title = VALUES(list_title), '
            . 'items = VALUES(items), link_label = VALUES(link_label), link_path = VALUES(link_path)',
        );

        foreach ($items as $item) {
            $publicId = $this->demoId($this->text($item, 'id'));
            $slug = 'demo-' . $this->text($item, 'id');
            $blocks = $item['blocks'] ?? [];
            if (!is_array($blocks)) {
                throw new RuntimeException('Newsletter blocks must be an array.');
            }
            $checkIssue->execute([
                'slug' => $slug,
                'issue' => (int) ($item['issue'] ?? 0),
                'public_id' => $publicId,
            ]);
            if ($checkIssue->fetchColumn() !== false) {
                throw new RuntimeException('A newsletter slug or issue is already used by non-demo content.');
            }
            $newsletterInsert->execute([
                'public_id' => $publicId,
                'slug' => $slug,
                'issue' => (int) ($item['issue'] ?? 0),
                'title' => $this->text($item, 'title'),
                'subtitle' => $this->text($item, 'subtitle'),
                'cover_media_id' => $this->optionalMediaId($item['cover'] ?? null),
                'reading_minutes' => max(1, (int) ($item['readingMinutes'] ?? 1)),
                'author_id' => $this->memberId($item, 'authorId'),
                'published_on' => $this->date($item, 'date'),
            ]);
            $newsletterFind->execute(['public_id' => $publicId]);
            $newsletterId = $newsletterFind->fetchColumn();
            if ($newsletterId === false) {
                throw new RuntimeException('Could not retrieve seeded newsletter ' . $publicId);
            }
            foreach (array_values($blocks) as $position => $block) {
                if (!is_array($block)) {
                    throw new RuntimeException('A newsletter block has an invalid format.');
                }
                $kind = $this->text($block, 'kind');
                $blockInsert->execute([
                    'newsletter_id' => (int) $newsletterId,
                    'position' => $position + 1,
                    'kind' => $kind,
                    'body' => isset($block['text']) ? (string) $block['text'] : null,
                    'author' => isset($block['author']) ? (string) $block['author'] : null,
                    'media_id' => $kind === 'image' ? $this->optionalMediaId($block['src'] ?? null) : null,
                    'caption' => isset($block['caption']) ? (string) $block['caption'] : null,
                    'list_title' => isset($block['title']) ? (string) $block['title'] : null,
                    'items' => isset($block['items']) ? json_encode($block['items'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) : null,
                    'link_label' => isset($block['label']) ? (string) $block['label'] : null,
                    'link_path' => isset($block['to']) ? (string) $block['to'] : null,
                ]);
            }
        }
        return count($items);
    }

}
