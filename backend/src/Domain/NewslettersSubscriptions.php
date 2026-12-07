<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait NewslettersSubscriptions
{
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

}
