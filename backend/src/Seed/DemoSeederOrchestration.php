<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederOrchestration
{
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

}
