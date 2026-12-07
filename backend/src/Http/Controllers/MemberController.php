<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Members;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use PDOException;

final class MemberController
{
    use \App\Http\Controllers\MemberControllerDirectoryActions,
        \App\Http\Controllers\MemberControllerFavoriteActions,
        \App\Http\Controllers\MemberControllerProfileActions,
        \App\Http\Controllers\MemberControllerRequestValidation;

}
