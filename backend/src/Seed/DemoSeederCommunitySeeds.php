<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederCommunitySeeds
{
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

}
