<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Connection;
use App\Http\Request;
use App\Support\Env;
use InvalidArgumentException;
use RuntimeException;

final class Sessions
{
    use \App\Auth\SessionsSessionCreation,
        \App\Auth\SessionsSessionLookup,
        \App\Auth\SessionsSessionRevocation,
        \App\Auth\SessionsSessionCookie;





    }
