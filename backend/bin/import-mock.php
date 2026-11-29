<?php

declare(strict_types=1);

$projectRoot = dirname(__DIR__, 2);
$helper = __DIR__ . DIRECTORY_SEPARATOR . 'export-mock.mjs';
if (!is_file($helper)) {
    fwrite(STDERR, "Missing TypeScript export helper: {$helper}\n");
    exit(1);
}

$nodeBinary = getenv('NODE_BINARY');
$nodeBinary = is_string($nodeBinary) && trim($nodeBinary) !== '' ? trim($nodeBinary) : 'node';
$pipes = [];
$process = proc_open(
    [$nodeBinary, $helper],
    [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
    $pipes,
    $projectRoot,
);
if (!is_resource($process)) {
    fwrite(STDERR, "Could not start Node.js. Install Node.js or set NODE_BINARY.\n");
    exit(1);
}

fclose($pipes[0]);
$json = stream_get_contents($pipes[1]);
$stderr = stream_get_contents($pipes[2]);
fclose($pipes[1]);
fclose($pipes[2]);
$exitCode = proc_close($process);
if ($exitCode !== 0 || !is_string($json) || trim($json) === '') {
    fwrite(STDERR, is_string($stderr) && $stderr !== '' ? $stderr : "Could not export mock data.\n");
    exit($exitCode > 0 ? $exitCode : 1);
}

try {
    $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
} catch (JsonException $exception) {
    fwrite(STDERR, 'The TypeScript exporter returned invalid JSON: ' . $exception->getMessage() . "\n");
    exit(1);
}

$expected = [
    'MEMBERS', 'POSTS', 'ANNOUNCEMENTS', 'EVENTS', 'POLLS', 'NOTIFICATIONS',
    'GALLERY', 'PREMIUM', 'PRODUCTS', 'NEWSLETTERS', 'INITIAL_NEWSLETTER_SUBSCRIBERS',
];
foreach ($expected as $key) {
    if (!isset($data[$key]) || !is_array($data[$key])) {
        fwrite(STDERR, "The mock export is missing the {$key} array.\n");
        exit(1);
    }
}

$outputDirectory = __DIR__ . DIRECTORY_SEPARATOR . '..' . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'seed';
if (!is_dir($outputDirectory) && !mkdir($outputDirectory, 0770, true) && !is_dir($outputDirectory)) {
    fwrite(STDERR, "Could not create the seed output directory.\n");
    exit(1);
}

$outputPath = $outputDirectory . DIRECTORY_SEPARATOR . 'mock.json';
$temporaryPath = $outputPath . '.' . bin2hex(random_bytes(6)) . '.tmp';
$encoded = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
$payload = $encoded . PHP_EOL;
if (file_put_contents($temporaryPath, $payload, LOCK_EX) !== strlen($payload)) {
    @unlink($temporaryPath);
    fwrite(STDERR, "Could not write the exported mock file.\n");
    exit(1);
}
if (!rename($temporaryPath, $outputPath)) {
    @unlink($temporaryPath);
    fwrite(STDERR, "Could not finalize the exported mock file.\n");
    exit(1);
}

fwrite(STDOUT, 'Exported demo data to backend/storage/seed/mock.json (' . strlen($encoded) . " bytes).\n");
