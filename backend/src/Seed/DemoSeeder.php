<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

final class DemoSeeder
{
    private const IMAGE_FILES = [
        'temple-hero.jpg',
        'ellene-stage.jpg',
        'sanctuary.jpg',
        'art-anubis.jpg',
        'art-queen.jpg',
        'art-pyramid-city.jpg',
        'art-scarab.jpg',
        'event-live.jpg',
        'shop-merch.jpg',
    ];

    /** @var array<string, int> */
    private array $memberIds = [];

    /** @var array<string, int> */
    private array $mediaIds = [];

    /** @var array<string, int> */
    private array $collectionIds = [];

    public function __construct(
        private readonly PDO $pdo,
        private readonly string $projectRoot,
    ) {
    }

    /** @param array<string, mixed> $mock
     *  @return array<string, int>
     */
    public function seed(array $mock, bool $fresh = false): array
    {
        $this->validateMock($mock);
        $this->loadMemberIds($mock['MEMBERS']);

        $this->pdo->beginTransaction();
        try {
            $this->importMedia($mock['MEMBERS']);
            $this->ensureCollections();

            if ($fresh) {
                $this->deleteExistingDemoRows($mock);
            }

            $counts = [
                'posts' => $this->seedPosts($mock['POSTS']),
                'announcements' => $this->seedAnnouncements($mock['ANNOUNCEMENTS']),
                'events' => $this->seedEvents($mock['EVENTS']),
                'polls' => $this->seedPolls($mock['POLLS']),
                'gallery_items' => $this->seedGallery($mock['GALLERY']),
                'premium_items' => $this->seedPremium($mock['PREMIUM']),
                'products' => $this->seedProducts($mock['PRODUCTS']),
                'newsletters' => $this->seedNewsletters($mock['NEWSLETTERS']),
                'notifications' => $this->seedNotifications($mock['NOTIFICATIONS']),
            ];

            $this->pdo->commit();
            return $counts;
        } catch (Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }

    /** @param array<string, mixed> $mock */
    private function validateMock(array $mock): void
    {
        $required = [
            'MEMBERS', 'POSTS', 'ANNOUNCEMENTS', 'EVENTS', 'POLLS', 'NOTIFICATIONS',
            'GALLERY', 'PREMIUM', 'PRODUCTS', 'NEWSLETTERS', 'INITIAL_NEWSLETTER_SUBSCRIBERS',
        ];
        foreach ($required as $key) {
            if (!isset($mock[$key]) || !is_array($mock[$key])) {
                throw new RuntimeException('The mock data file is missing the ' . $key . ' array.');
            }
        }
    }

    /** @param list<array<string, mixed>> $members */
    private function loadMemberIds(array $members): void
    {
        $statement = $this->pdo->query('SELECT id, public_id FROM members');
        foreach ($statement->fetchAll() as $row) {
            $this->memberIds[(string) $row['public_id']] = (int) $row['id'];
        }

        foreach ($members as $member) {
            $publicId = $this->text($member, 'id');
            if (!isset($this->memberIds[$publicId])) {
                throw new RuntimeException('The required demo member is missing from members: ' . $publicId);
            }
        }
        foreach (['ellene', 'pamela'] as $requiredMember) {
            if (!isset($this->memberIds[$requiredMember])) {
                throw new RuntimeException('Required demo account not found: ' . $requiredMember);
            }
        }
    }

    /** @param list<array<string, mixed>> $members */
    private function importMedia(array $members): void
    {
        $elleneId = $this->memberIds['ellene'];
        $sourceDirectory = $this->projectRoot . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'demo';
        $storageRoot = Storage::storageRoot();
        $demoDirectory = $storageRoot . DIRECTORY_SEPARATOR . 'demo';
        if (!is_dir($demoDirectory) && !mkdir($demoDirectory, 0770, true) && !is_dir($demoDirectory)) {
            throw new RuntimeException('The private demo media directory could not be created.');
        }

        foreach (self::IMAGE_FILES as $fileName) {
            $source = $sourceDirectory . DIRECTORY_SEPARATOR . $fileName;
            if (!is_file($source)) {
                throw new RuntimeException('Required demo image not found: public/demo/' . $fileName);
            }

            $target = $demoDirectory . DIRECTORY_SEPARATOR . $fileName;
            $sourceChecksum = hash_file('sha256', $source);
            if (!is_string($sourceChecksum)) {
                throw new RuntimeException('Could not calculate the checksum for public/demo/' . $fileName);
            }
            if (!is_file($target) || hash_file('sha256', $target) !== $sourceChecksum) {
                $temporary = $target . '.' . bin2hex(random_bytes(6)) . '.tmp';
                if (!copy($source, $temporary) || !rename($temporary, $target)) {
                    @unlink($temporary);
                    throw new RuntimeException('Could not copy the private demo image: ' . $fileName);
                }
            }

            $fileInfo = new \finfo(FILEINFO_MIME_TYPE);
            $mime = $fileInfo->file($target);
            $imageInfo = @getimagesize($target);
            if (
                !in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)
                || !is_array($imageInfo)
                || !isset($imageInfo[0], $imageInfo[1])
            ) {
                throw new RuntimeException('Unsupported or invalid demo image: ' . $fileName);
            }

            $publicId = 'demo-media-' . pathinfo($fileName, PATHINFO_FILENAME);
            $storagePath = 'demo/' . $fileName;
            $size = filesize($target);
            if (!is_int($size)) {
                throw new RuntimeException('Could not read the size of demo image: ' . $fileName);
            }

            $insert = $this->pdo->prepare(
                'INSERT INTO media_assets '
                . '(public_id, owner_id, storage_path, mime_type, byte_size, width, height, checksum) '
                . 'VALUES (:public_id, :owner_id, :storage_path, :mime_type, :byte_size, :width, :height, :checksum) '
                . 'ON DUPLICATE KEY UPDATE owner_id = VALUES(owner_id), storage_path = VALUES(storage_path), '
                . 'mime_type = VALUES(mime_type), byte_size = VALUES(byte_size), width = VALUES(width), '
                . 'height = VALUES(height), checksum = VALUES(checksum)',
            );
            $insert->execute([
                'public_id' => $publicId,
                'owner_id' => $elleneId,
                'storage_path' => $storagePath,
                'mime_type' => $mime,
                'byte_size' => $size,
                'width' => (int) $imageInfo[0],
                'height' => (int) $imageInfo[1],
                'checksum' => $sourceChecksum,
            ]);

            $find = $this->pdo->prepare('SELECT id FROM media_assets WHERE public_id = :public_id');
            $find->execute(['public_id' => $publicId]);
            $mediaId = $find->fetchColumn();
            if ($mediaId === false) {
                throw new RuntimeException('Could not retrieve imported demo media: ' . $fileName);
            }
            $this->mediaIds['/demo/' . $fileName] = (int) $mediaId;
            $this->mediaIds[$fileName] = (int) $mediaId;
        }

        $updateCover = $this->pdo->prepare(
            'UPDATE members SET cover_url = :cover_url '
            . 'WHERE public_id = :public_id AND cover_url = :legacy_cover',
        );
        foreach ($members as $member) {
            $memberId = $this->text($member, 'id');
            $cover = $member['cover'] ?? null;
            if (!is_string($cover) || !isset($this->mediaIds[$cover])) {
                continue;
            }
            $updateCover->execute([
                'cover_url' => '/api/v1/media/' . $this->mediaPublicId($cover),
                'public_id' => $memberId,
                'legacy_cover' => $cover,
            ]);
        }
    }

    private function mediaPublicId(string $source): string
    {
        $fileName = basename($source);
        return 'demo-media-' . pathinfo($fileName, PATHINFO_FILENAME);
    }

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

    /** @param list<array<string, mixed>> $items */
    private function seedPosts(array $items): int
    {
        $insert = $this->pdo->prepare(
            'INSERT INTO posts (public_id, author_id, category, body, media_id, status, reactions_count, comments_count, created_at) '
            . 'VALUES (:public_id, :author_id, :category, :body, :media_id, \'published\', :reactions_count, :comments_count, :created_at) '
            . 'ON DUPLICATE KEY UPDATE author_id = VALUES(author_id), category = VALUES(category), body = VALUES(body), '
            . 'media_id = VALUES(media_id), status = VALUES(status), reactions_count = VALUES(reactions_count), '
            . 'comments_count = VALUES(comments_count), created_at = VALUES(created_at)',
        );
        $find = $this->pdo->prepare('SELECT id FROM posts WHERE public_id = :public_id');
        $comments = $this->pdo->prepare(
            'INSERT INTO comments (public_id, post_id, author_id, body, status, created_at) '
            . 'VALUES (:public_id, :post_id, :author_id, :body, \'published\', :created_at) '
            . 'ON DUPLICATE KEY UPDATE post_id = VALUES(post_id), author_id = VALUES(author_id), '
            . 'body = VALUES(body), status = VALUES(status), created_at = VALUES(created_at)',
        );

        foreach ($items as $item) {
            $mockId = $this->text($item, 'id');
            $commentRows = $item['comments'] ?? [];
            if (!is_array($commentRows)) {
                throw new RuntimeException('Post comments must be an array.');
            }
            $insert->execute([
                'public_id' => $this->demoId($mockId),
                'author_id' => $this->memberId($item, 'authorId'),
                'category' => $this->text($item, 'category'),
                'body' => $this->text($item, 'text'),
                'media_id' => $this->optionalMediaId($item['image'] ?? null),
                'reactions_count' => max(0, (int) ($item['reactions'] ?? 0)),
                'comments_count' => count($commentRows),
                'created_at' => $this->dateTime($item, 'createdAt'),
            ]);
            $find->execute(['public_id' => $this->demoId($mockId)]);
            $postId = $find->fetchColumn();
            if ($postId === false) {
                throw new RuntimeException('Could not retrieve seeded post ' . $mockId);
            }
            foreach ($commentRows as $comment) {
                if (!is_array($comment)) {
                    throw new RuntimeException('A post comment has an invalid format.');
                }
                $comments->execute([
                    'public_id' => $this->demoId($this->text($comment, 'id')),
                    'post_id' => (int) $postId,
                    'author_id' => $this->memberId($comment, 'authorId'),
                    'body' => $this->text($comment, 'text'),
                    'created_at' => $this->dateTime($comment, 'createdAt'),
                ]);
            }
        }
        return count($items);
    }

    /** @param list<array<string, mixed>> $items */
    private function seedAnnouncements(array $items): int
    {
        $statement = $this->pdo->prepare(
            'INSERT INTO announcements (public_id, author_id, kind, title, body, media_id, published_on, status) '
            . 'VALUES (:public_id, :author_id, :kind, :title, :body, :media_id, :published_on, \'published\') '
            . 'ON DUPLICATE KEY UPDATE author_id = VALUES(author_id), kind = VALUES(kind), title = VALUES(title), '
            . 'body = VALUES(body), media_id = VALUES(media_id), published_on = VALUES(published_on), status = VALUES(status)',
        );
        foreach ($items as $item) {
            $statement->execute([
                'public_id' => $this->demoId($this->text($item, 'id')),
                'author_id' => $this->memberIds['ellene'],
                'kind' => $this->text($item, 'kind'),
                'title' => $this->text($item, 'title'),
                'body' => $this->text($item, 'body'),
                'media_id' => $this->optionalMediaId($item['image'] ?? null),
                'published_on' => $this->date($item, 'date'),
            ]);
        }
        return count($items);
    }

    /** @param list<array<string, mixed>> $items */
    private function seedEvents(array $items): int
    {
        $statement = $this->pdo->prepare(
            'INSERT INTO events (public_id, title, description, starts_at, duration_min, kind, media_id, premium_only, attendees_count, status, created_by) '
            . 'VALUES (:public_id, :title, :description, :starts_at, :duration_min, :kind, :media_id, :premium_only, :attendees_count, \'scheduled\', :created_by) '
            . 'ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), starts_at = VALUES(starts_at), '
            . 'duration_min = VALUES(duration_min), kind = VALUES(kind), media_id = VALUES(media_id), '
            . 'premium_only = VALUES(premium_only), attendees_count = VALUES(attendees_count), status = VALUES(status), created_by = VALUES(created_by)',
        );
        foreach ($items as $item) {
            $statement->execute([
                'public_id' => $this->demoId($this->text($item, 'id')),
                'title' => $this->text($item, 'title'),
                'description' => $this->text($item, 'description'),
                'starts_at' => $this->dateTime($item, 'date'),
                'duration_min' => max(1, (int) ($item['durationMin'] ?? 60)),
                'kind' => $this->text($item, 'kind'),
                'media_id' => $this->optionalMediaId($item['image'] ?? null),
                'premium_only' => !empty($item['premiumOnly']) ? 1 : 0,
                'attendees_count' => max(0, (int) ($item['attendees'] ?? 0)),
                'created_by' => $this->memberIds['ellene'],
            ]);
        }
        return count($items);
    }

    /** @param list<array<string, mixed>> $items */
    private function seedPolls(array $items): int
    {
        $pollInsert = $this->pdo->prepare(
            'INSERT INTO polls (public_id, question, closes_at, status, created_by) '
            . 'VALUES (:public_id, :question, :closes_at, :status, :created_by) '
            . 'ON DUPLICATE KEY UPDATE question = VALUES(question), closes_at = VALUES(closes_at), '
            . 'status = VALUES(status), created_by = VALUES(created_by)',
        );
        $pollFind = $this->pdo->prepare('SELECT id FROM polls WHERE public_id = :public_id');
        $optionInsert = $this->pdo->prepare(
            'INSERT INTO poll_options (poll_id, label, position, votes_count) '
            . 'VALUES (:poll_id, :label, :position, :votes_count) '
            . 'ON DUPLICATE KEY UPDATE label = VALUES(label)',
        );
        foreach ($items as $item) {
            $publicId = $this->demoId($this->text($item, 'id'));
            $options = $item['options'] ?? [];
            if (!is_array($options) || count($options) < 2 || count($options) > 8) {
                throw new RuntimeException('A demo poll must contain between 2 and 8 options.');
            }
            $pollInsert->execute([
                'public_id' => $publicId,
                'question' => $this->text($item, 'question'),
                'closes_at' => $this->dateTime($item, 'closesAt'),
                'status' => !empty($item['closed']) ? 'closed' : 'open',
                'created_by' => $this->memberIds['ellene'],
            ]);
            $pollFind->execute(['public_id' => $publicId]);
            $pollId = $pollFind->fetchColumn();
            if ($pollId === false) {
                throw new RuntimeException('Could not retrieve seeded poll ' . $publicId);
            }
            foreach (array_values($options) as $position => $option) {
                if (!is_array($option)) {
                    throw new RuntimeException('A poll option has an invalid format.');
                }
                $optionInsert->execute([
                    'poll_id' => (int) $pollId,
                    'label' => $this->text($option, 'label'),
                    'position' => $position + 1,
                    'votes_count' => max(0, (int) ($option['votes'] ?? 0)),
                ]);
            }
        }
        return count($items);
    }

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

    /** @param list<array<string, mixed>> $items */
    private function seedNotifications(array $items): int
    {
        $statement = $this->pdo->prepare(
            'INSERT INTO notifications (public_id, member_id, kind, message, link, created_at) '
            . 'VALUES (:public_id, :member_id, :kind, :message, :link, :created_at) '
            . 'ON DUPLICATE KEY UPDATE member_id = VALUES(member_id), kind = VALUES(kind), message = VALUES(message), '
            . 'link = VALUES(link), created_at = VALUES(created_at)',
        );
        foreach ($items as $item) {
            $statement->execute([
                'public_id' => $this->demoId($this->text($item, 'id')),
                'member_id' => $this->memberIds['pamela'],
                'kind' => $this->text($item, 'kind'),
                'message' => $this->text($item, 'text'),
                'link' => $this->text($item, 'link'),
                'created_at' => $this->dateTime($item, 'createdAt'),
            ]);
        }
        return count($items);
    }

    private function optionalMediaId(mixed $source): ?int
    {
        if ($source === null) {
            return null;
        }
        if (!is_string($source) || !isset($this->mediaIds[$source])) {
            throw new RuntimeException('A demo content item references an image that was not imported: ' . (string) $source);
        }
        return $this->mediaIds[$source];
    }

    /** @param array<string, mixed> $item */
    private function memberId(array $item, string $key): int
    {
        $publicId = $this->text($item, $key);
        if (!isset($this->memberIds[$publicId])) {
            throw new RuntimeException('A demo content item references an unknown member: ' . $publicId);
        }
        return $this->memberIds[$publicId];
    }

    /** @param array<string, mixed> $item */
    private function text(array $item, string $key): string
    {
        $value = $item[$key] ?? null;
        if (!is_string($value) || trim($value) === '') {
            throw new RuntimeException('Expected a non-empty string for demo field: ' . $key);
        }
        return $value;
    }

    private function demoId(string $sourceId): string
    {
        if (preg_match('/\A[a-z0-9-]{1,26}\z/iD', $sourceId) !== 1) {
            throw new RuntimeException('A demo public ID has an invalid format.');
        }
        return 'demo-' . $sourceId;
    }

    private function dateTime(array $item, string $key): string
    {
        try {
            return (new \DateTimeImmutable($this->text($item, $key)))
                ->setTimezone(new \DateTimeZone('UTC'))
                ->format('Y-m-d H:i:s');
        } catch (\Throwable $exception) {
            throw new RuntimeException('Invalid date in demo field: ' . $key, 0, $exception);
        }
    }

    private function date(array $item, string $key): string
    {
        try {
            return (new \DateTimeImmutable($this->text($item, $key)))
                ->setTimezone(new \DateTimeZone('UTC'))
                ->format('Y-m-d');
        } catch (\Throwable $exception) {
            throw new RuntimeException('Invalid date in demo field: ' . $key, 0, $exception);
        }
    }

    private function durationSeconds(mixed $duration): ?int
    {
        if ($duration === null) {
            return null;
        }
        if (!is_string($duration) || preg_match('/\A([0-9]{1,3}):([0-5][0-9])\z/D', $duration, $parts) !== 1) {
            throw new RuntimeException('Invalid demo duration format.');
        }
        return ((int) $parts[1] * 60) + (int) $parts[2];
    }

    private function slug(string $value): string
    {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value);
        $normalized = strtolower(is_string($ascii) ? $ascii : $value);
        $slug = trim((string) preg_replace('/[^a-z0-9]+/', '-', $normalized), '-');
        if ($slug === '' || strlen($slug) > 60) {
            throw new RuntimeException('A product name could not be converted into a valid slug.');
        }
        return $slug;
    }
}
