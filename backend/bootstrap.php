<?php

declare(strict_types=1);

use App\Http\ErrorHandler;
use App\Support\Env;

$backendRoot = __DIR__;

spl_autoload_register(static function (string $class) use ($backendRoot): void {
    $prefix = 'App\\';

    if (!str_starts_with($class, $prefix)) {
        return;
    }

    $relativeClass = substr($class, strlen($prefix));
    if ($relativeClass === '' || !preg_match('/\A[A-Za-z0-9_\\\\]+\z/D', $relativeClass)) {
        return;
    }

    $file = $backendRoot . '/src/' . str_replace('\\', '/', $relativeClass) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

date_default_timezone_set('UTC');

set_error_handler([ErrorHandler::class, 'handleError']);
set_exception_handler([ErrorHandler::class, 'handleException']);

Env::load($backendRoot . '/.env');

return $backendRoot;
