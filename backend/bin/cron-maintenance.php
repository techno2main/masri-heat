<?php

declare(strict_types=1);

use App\Domain\Maintenance;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit(1);
}

try {
    require dirname(__DIR__) . '/bootstrap.php';

    $result = Maintenance::run();
    fwrite(STDOUT, json_encode($result, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) . "\n");
} catch (Throwable $exception) {
    fwrite(STDERR, 'Maintenance failed: ' . $exception->getMessage() . "\n");
    exit(1);
}
