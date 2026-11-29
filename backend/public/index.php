<?php

declare(strict_types=1);

use App\Http\Request;
use App\Http\Router;

$backendRoot = require dirname(__DIR__) . '/bootstrap.php';
$routes = require $backendRoot . '/routes/api.php';

(new Router($routes))->dispatch(Request::fromGlobals());
