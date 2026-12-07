<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederPostSeeds
{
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

}
