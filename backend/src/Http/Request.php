<?php

declare(strict_types=1);

namespace App\Http;

use JsonException;

final class Request
{
    /**
     * @param array<string, mixed> $query
     * @param array<string, mixed> $files
     * @param array<string, string> $headers
     */
    private function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $query,
        public readonly mixed $json,
        public readonly ?string $jsonError,
        public readonly array $files,
        public readonly ?string $ip,
        public readonly array $headers,
        public readonly string $requestId,
    ) {
    }

    /**
     */
    public static function fromGlobals(): self
    {
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        $uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        $path = parse_url($uri, PHP_URL_PATH);
        $path = is_string($path) && $path !== '' ? $path : '/';

        if ($path === '/api/v1') {
            $path = '/';
        } elseif (str_starts_with($path, '/api/v1/')) {
            $path = substr($path, strlen('/api/v1'));
        }

        if ($path !== '/') {
            $path = rtrim($path, '/');
            if ($path === '') {
                $path = '/';
            }
        }

        $headers = self::readHeaders();
        $json = null;
        $jsonError = null;
        $contentType = strtolower(trim(explode(';', $headers['content-type'] ?? '')[0]));
        if (
            $contentType === 'application/json'
            || (str_starts_with($contentType, 'application/') && str_ends_with($contentType, '+json'))
        ) {
            $body = file_get_contents('php://input');
            if ($body !== false && trim($body) !== '') {
                try {
                    $json = json_decode($body, true, 512, JSON_THROW_ON_ERROR);
                } catch (JsonException) {
                    $jsonError = 'invalid_json';
                }
            }
        }

        $ip = $_SERVER['REMOTE_ADDR'] ?? null;

        return new self(
            $method,
            $path,
            is_array($_GET) ? $_GET : [],
            $json,
            $jsonError,
            is_array($_FILES) ? $_FILES : [],
            is_string($ip) && $ip !== '' ? $ip : null,
            $headers,
            bin2hex(random_bytes(16)),
        );
    }

    private static function readHeaders(): array
    {
        $headers = [];

        if (function_exists('getallheaders')) {
            $provided = getallheaders();
            if (is_array($provided)) {
                foreach ($provided as $name => $value) {
                    if (is_string($name) && is_scalar($value)) {
                        $headers[strtolower($name)] = trim((string) $value);
                    }
                }
            }
        }

        foreach ($_SERVER as $name => $value) {
            if (!is_string($name) || !is_string($value)) {
                continue;
            }

            if (str_starts_with($name, 'HTTP_')) {
                $headerName = strtolower(str_replace('_', '-', substr($name, 5)));
                $headers[$headerName] ??= trim($value);
            }
        }

        if (isset($_SERVER['CONTENT_TYPE']) && is_string($_SERVER['CONTENT_TYPE'])) {
            $headers['content-type'] ??= trim($_SERVER['CONTENT_TYPE']);
        }

        return $headers;
    }
}
