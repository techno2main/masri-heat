<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Comments
{
    use \App\Domain\CommentsCommentQueries,
        \App\Domain\CommentsCommentMutations,
        \App\Domain\CommentsCommentRules;






    }
