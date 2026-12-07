<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Auth\Passwords;
use App\Auth\RateLimiter;
use App\Auth\Sessions;
use App\Domain\Billing;
use App\Domain\Notifications;
use App\Db\Connection;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use App\Support\Env;
use PDO;
use PDOException;
use Throwable;

trait AuthControllerRequestValidation
{
/** @return array<string, mixed> */
    private static function jsonBody(Request $request): array
    {
        if ($request->jsonError !== null) {
            Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        }
        if (!is_array($request->json)) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }

        return $request->json;
    }

private static function email(mixed $value, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid email address is required.', 422, [], $request->requestId);
        }

        $email = strtolower(trim($value));
        if (strlen($email) > 190 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            Response::error('validation_failed', 'A valid email address is required.', 422, [], $request->requestId);
        }

        return $email;
    }

private static function invitationCode(mixed $value, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('invitation_invalid', 'This invitation code is not valid.', 422, [], $request->requestId);
        }

        $code = strtoupper(trim($value));
        if ($code === '' || strlen($code) > 32 || preg_match('/\A[A-Z0-9-]+\z/D', $code) !== 1) {
            Response::error('invitation_invalid', 'This invitation code is not valid.', 422, [], $request->requestId);
        }

        return $code;
    }

private static function boundedText(mixed $value, string $field, int $min, int $max, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }

        $value = trim($value);
        $length = self::textLength($value);
        if ($length < $min || $length > $max || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' length is invalid.', 422, [], $request->requestId);
        }

        return $value;
    }

private static function textLength(string $value): int
    {
        if (function_exists('mb_strlen')) {
            return mb_strlen($value, 'UTF-8');
        }

        $count = preg_match_all('/./us', $value);
        return $count === false ? strlen($value) : $count;
    }

}
