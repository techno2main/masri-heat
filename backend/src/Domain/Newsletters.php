<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Newsletters
{
    use \App\Domain\NewslettersEditions,
        \App\Domain\NewslettersSubscriptions,
        \App\Domain\NewslettersNewsletterBlocks;

    private const LINK_PATHS = [
        '/wall', '/members', '/events', '/ellene', '/sanctuary',
        '/gallery', '/oracle', '/shop', '/membership',
    ];












    }
