<?php

declare(strict_types=1);

use App\Db\Connection;
use App\Seed\DemoSeeder;
use App\Support\Env;

$backendRoot = require dirname(__DIR__) . '/bootstrap.php';
$projectRoot = dirname($backendRoot);
$arguments = array_slice($argv ?? [], 1);
$unknownArguments = array_values(array_diff($arguments, ['--fresh']));
if ($unknownArguments !== []) {
    fwrite(STDERR, "Usage: php backend/bin/seed-demo.php [--fresh]\n");
    exit(2);
}

$fresh = in_array('--fresh', $arguments, true);
if ($fresh && Env::get('APP_ENV', 'local') === 'production') {
    fwrite(STDERR, "Refusing --fresh while APP_ENV=production.\n");
    exit(2);
}

$mockPath = $backendRoot . '/storage/seed/mock.json';
if (!is_file($mockPath)) {
    fwrite(STDERR, "Missing backend/storage/seed/mock.json; run php backend/bin/import-mock.php first.\n");
    exit(2);
}

$contents = file_get_contents($mockPath);
if (!is_string($contents)) {
    fwrite(STDERR, "Could not read backend/storage/seed/mock.json.\n");
    exit(1);
}

try {
    $mock = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($mock)) {
        throw new RuntimeException('The mock JSON root must be an object.');
    }
    $counts = (new DemoSeeder(Connection::pdo(), $projectRoot))->seed($mock, $fresh);
    fwrite(STDOUT, ($fresh ? 'Fresh demo seed complete: ' : 'Demo seed complete: ')
        . json_encode($counts, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n");
} catch (Throwable $exception) {
    fwrite(STDERR, 'Demo seed failed: ' . $exception->getMessage() . "\n");
    exit(1);
}
