<?php

declare(strict_types=1);

namespace App\Http;

use App\Support\Env;
use ErrorException;
use JsonException;
use Throwable;

final class ErrorHandler
{
    public static function handleError(
        int $severity,
        string $message,
        string $file,
        int $line,
    ): bool {
        if ((error_reporting() & $severity) === 0) {
            return false;
        }

        throw new ErrorException($message, 0, $severity, $file, $line);
    }

    public static function handleException(Throwable $exception): void
    {
        $isLocal = Env::get('APP_ENV', 'local') === 'local';

        error_log(sprintf(
            '[MASRI HEAT] Unhandled %s at %s:%d',
            $exception::class,
            $exception->getFile(),
            $exception->getLine(),
        ));

        if (headers_sent() === false) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store');
        }

        $error = ['code' => 'server_error'];
        if ($isLocal) {
            $error['message'] = $exception->getMessage();
            $error['trace'] = $exception->getTraceAsString();
        }

        try {
            echo json_encode(
                ['error' => $error],
                JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR,
            );
        } catch (JsonException) {
            echo '{"error":{"code":"server_error"}}';
        }
    }
}
