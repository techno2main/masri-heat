<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Posts
{
    use \App\Domain\PostsPostQueries,
        \App\Domain\PostsPostMutations,
        \App\Domain\PostsPostRules;

    private static ?bool $supportsMediaFraming = null;











    }

final class InvalidPostMedia extends \InvalidArgumentException
{
}
