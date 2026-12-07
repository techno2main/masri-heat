<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Notifications
{
    use \App\Domain\NotificationsPostDelivery,
        \App\Domain\NotificationsPublicationDelivery,
        \App\Domain\NotificationsInbox,
        \App\Domain\NotificationsNotificationRecipients;

    private const KINDS = ['post', 'comment', 'reaction', 'event', 'announcement', 'premium', 'member_joined'];


















    }
