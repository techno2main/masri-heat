<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use PDO;

final class Stats
{
    private const HOME_TAB_IDS = ['wall', 'ellene', 'newsletters', 'members', 'events', 'gallery', 'shop', 'oracle', 'membership'];

    public static function homeTabs(): array
    {
        $statement = Connection::pdo()->prepare('SELECT value FROM settings WHERE setting_key = :setting_key LIMIT 1');
        $statement->execute(['setting_key' => 'home_tabs']);
        $value = $statement->fetchColumn();
        $tabs = is_string($value) ? json_decode($value, true) : null;
        if (!is_array($tabs) || !array_is_list($tabs)) return ['wall', 'ellene'];
        $tabs = array_map(
            static fn (string $tab): string => $tab === 'sanctuary' ? 'ellene' : $tab,
            array_filter($tabs, static fn ($tab): bool => is_string($tab)),
        );
        return array_values(array_slice(array_unique(array_filter($tabs, static fn ($tab): bool => in_array($tab, self::HOME_TAB_IDS, true))), 0, 5));
    }

    public static function saveHomeTabs(array $tabs): array
    {
        $tabs = array_map(
            static fn (string $tab): string => $tab === 'sanctuary' ? 'ellene' : $tab,
            array_filter($tabs, static fn ($tab): bool => is_string($tab)),
        );
        $tabs = array_values(array_unique(array_filter($tabs, static fn ($tab): bool => in_array($tab, self::HOME_TAB_IDS, true))));
        $statement = Connection::pdo()->prepare('INSERT INTO settings (setting_key, value) VALUES (:setting_key, :value) ON DUPLICATE KEY UPDATE value = VALUES(value)');
        $statement->execute(['setting_key' => 'home_tabs', 'value' => json_encode($tabs, JSON_THROW_ON_ERROR)]);
        return $tabs;
    }

    public static function public(): array
    {
        $row = Connection::pdo()->query(
            "SELECT (SELECT COUNT(*) FROM members WHERE status = 'active') AS members, "
            . "(SELECT COUNT(*) FROM posts WHERE status = 'published' AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)) AS posts_this_week, "
            . "(SELECT COUNT(DISTINCT country) FROM members WHERE status = 'active' AND country <> '') AS countries, "
            . "(SELECT MIN(starts_at) FROM events WHERE status = 'scheduled' AND starts_at >= UTC_TIMESTAMP()) AS next_live_at",
        )->fetch(PDO::FETCH_ASSOC);
        return ['members' => (int) $row['members'], 'postsThisWeek' => (int) $row['posts_this_week'], 'countries' => (int) $row['countries'], 'nextLiveAt' => $row['next_live_at'] === null ? null : str_replace(' ', 'T', (string) $row['next_live_at']) . 'Z'];
    }

    public static function admin(): array
    {
        $pdo = Connection::pdo();
        $roles = $pdo->query('SELECT role, COUNT(*) AS count FROM members GROUP BY role')->fetchAll(PDO::FETCH_KEY_PAIR);
        $statuses = $pdo->query('SELECT status, COUNT(*) AS count FROM members GROUP BY status')->fetchAll(PDO::FETCH_KEY_PAIR);
        $row = $pdo->query(
            "SELECT (SELECT COUNT(*) FROM posts WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)) AS posts_7d, "
            . "(SELECT COUNT(*) FROM newsletter_subscriptions WHERE unsubscribed_at IS NULL) AS papyrus_subscribers, "
            . "(SELECT COUNT(*) FROM orders WHERE status = 'paid' AND paid_at >= DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01')) AS orders_this_month, "
            . "(SELECT COALESCE(SUM(total), 0) FROM orders WHERE status = 'paid' AND paid_at >= DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01')) AS revenue_this_month",
        )->fetch(PDO::FETCH_ASSOC);
        return ['membersByRole' => array_map('intval', $roles), 'membersByStatus' => array_map('intval', $statuses), 'postsLast7Days' => (int) $row['posts_7d'], 'activePapyrusSubscribers' => (int) $row['papyrus_subscribers'], 'paidOrdersThisMonth' => (int) $row['orders_this_month'], 'simulatedRevenueThisMonth' => (string) $row['revenue_this_month'], 'currency' => 'USD'];
    }

    public static function home(int $viewerId, string $role): array
    {
        $posts = Posts::search(null, null, 1, 3, $viewerId)['posts'];
        $events = Events::search($viewerId, gmdate('Y-m-d'), null, null, 1, 3)['events'];
        $gallery = Gallery::search(null, null, null, 1, 4)['items'];
        $premium = array_slice(Premium::published(), 0, 3);
        if (!in_array($role, ['premium', 'admin', 'ellene'], true)) {
            $premium = array_map(static fn (array $item): array => ['id' => $item['id'], 'title' => $item['title'], 'cover' => $item['image']], $premium);
        }
        return ['stats' => self::public(), 'posts' => $posts, 'announcements' => array_slice(Announcements::published(), 0, 2), 'events' => $events, 'gallery' => $gallery, 'premium' => $premium, 'homeTabs' => self::homeTabs()];
    }
}
