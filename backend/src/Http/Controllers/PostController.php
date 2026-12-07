<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Comments;
use App\Domain\InvalidPostMedia;
use App\Domain\Posts;
use App\Domain\RateLimitExceeded;
use App\Domain\Reactions;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;

final class PostController
{
    use \App\Http\Controllers\PostControllerReadActions,
        \App\Http\Controllers\PostControllerMutationActions,
        \App\Http\Controllers\PostControllerCommentActions,
        \App\Http\Controllers\PostControllerRequestValidation;

}
