<?php

declare(strict_types=1);

namespace App\Http;

use JsonException;

final class Response
{
    public static function json(mixed $payload, int $status = 200, ?string $requestId = null, array $headers = []): never
    {
        $requestId = self::normalizeRequestId($requestId);

        try {
            $body = json_encode(
                $payload,
                JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR,
            );
        } catch (JsonException) {
            $status = 500;
            $body = sprintf(
                '{"error":{"code":"server_error"},"request_id":"%s"}',
                $requestId,
            );
        }

        self::sendHeaders($status, $requestId, $headers);
        echo $body;
        exit;
    }

    public static function noContent(?string $requestId = null): never
    {
        $requestId = self::normalizeRequestId($requestId);

        if (!headers_sent()) {
            http_response_code(204);
            header('X-Request-Id: ' . $requestId);
            header('X-Content-Type-Options: nosniff');
            header('Referrer-Policy: strict-origin-when-cross-origin');
            header('Cache-Control: no-store');
        }

        exit;
    }

    /**
     * @param array<string, mixed> $fields
     */
    public static function error(
        string $code,
        string $message,
        int $status = 400,
        array $fields = [],
        ?string $requestId = null,
    ): never {
        $requestId = self::normalizeRequestId($requestId);
        $error = [
            'code' => $code,
            'message' => $message,
        ];

        if ($fields !== []) {
            $error['fields'] = $fields;
        }

        self::json([
            'error' => $error,
            'request_id' => $requestId,
        ], $status, $requestId);
    }

    private static function sendHeaders(int $status, string $requestId, array $extraHeaders = []): void
    {
        if (headers_sent()) {
            return;
        }

        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Request-Id: ' . $requestId);
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Cache-Control: no-store');
        foreach ($extraHeaders as $name => $value) {
            if (
                is_string($name)
                && is_string($value)
                && preg_match('/\A[A-Za-z0-9-]+\z/D', $name) === 1
                && preg_match('/[\r\n]/', $value) !== 1
            ) {
                header($name . ': ' . $value, true);
            }
        }
    }

    private static function normalizeRequestId(?string $requestId): string
    {
        if ($requestId !== null && preg_match('/\A[a-f0-9]{32}\z/iD', $requestId) === 1) {
            return strtolower($requestId);
        }

        return bin2hex(random_bytes(16));
    }
}
