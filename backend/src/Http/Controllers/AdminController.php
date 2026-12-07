<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

final class AdminController
{
    use \App\Http\Controllers\AdminControllerBadgeActions,
        \App\Http\Controllers\AdminControllerMemberActions,
        \App\Http\Controllers\AdminControllerModerationActions,
        \App\Http\Controllers\AdminControllerInvitationActions,
        \App\Http\Controllers\AdminControllerAuditActions,
        \App\Http\Controllers\AdminControllerRequestValidation;

}
