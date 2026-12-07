<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Auth\Passwords;
use App\Auth\RateLimiter;
use App\Auth\Sessions;
use App\Domain\Billing;
use App\Domain\Notifications;
use App\Db\Connection;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use App\Support\Env;
use PDO;
use PDOException;
use Throwable;

final class AuthSessionController
{
    private const DUMMY_PASSWORD_HASH = '$2y$12$bWAGP2BVbiXXjYc45aqi8uTIn7qMwu5jWfxjt2NScjyFohUs..S0S';

    use \App\Http\Controllers\AuthControllerSessionActions,
        \App\Http\Controllers\AuthControllerRequestValidation,
        \App\Http\Controllers\AuthControllerAccountRules,
        \App\Http\Controllers\AuthControllerMemberPayload;
}
