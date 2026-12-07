<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Comments;
use App\Domain\InvalidPostMedia;
use App\Domain\Posts;
use App\Domain\RateLimitExceeded;
use App\Domain\Reactions;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;

trait PostControllerRequestValidation
{
private static function pathId(array $parameters, Request $request): string
    {
        $id = $parameters['id'] ?? '';
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $id) !== 1) {
            Response::error('not_found', 'The requested resource was not found.', 404, [], $request->requestId);
        }
        return $id;
    }

private static function optionalQueryText(mixed $value, string $field, int $maxLength, Request $request): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value)) {
            Response::error('validation_failed', 'The ' . $field . ' parameter must be text.', 422, [], $request->requestId);
        }
        $value = trim($value);
        if (self::textLength($value) > $maxLength || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' parameter is invalid.', 422, [], $request->requestId);
        }
        return $value === '' ? null : $value;
    }

private static function queryInteger(
        mixed $value,
        string $field,
        int $default,
        int $min,
        int $max,
        Request $request,
    ): int {
        if ($value === null || $value === '') {
            return $default;
        }
        if ((!is_string($value) && !is_int($value)) || preg_match('/\A[0-9]+\z/D', (string) $value) !== 1) {
            Response::error('validation_failed', 'The ' . $field . ' parameter must be a positive integer.', 422, [], $request->requestId);
        }
        $integer = filter_var($value, FILTER_VALIDATE_INT);
        if ($integer === false || $integer < $min || $integer > $max) {
            Response::error('validation_failed', 'The ' . $field . ' parameter is out of range.', 422, [], $request->requestId);
        }
        return $integer;
    }

/** @return array<string, mixed> */
    private static function jsonBody(Request $request): array
    {
        if ($request->jsonError !== null) {
            Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        }
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }
        return $request->json;
    }

private static function boundedText(
        mixed $value,
        string $field,
        int $minLength,
        int $maxLength,
        Request $request,
        bool $allowNewlines = false,
    ): string {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }
        if (function_exists('mb_check_encoding') && !mb_check_encoding($value, 'UTF-8')) {
            Response::error('validation_failed', 'The ' . $field . ' must use valid UTF-8.', 422, [], $request->requestId);
        }
        $value = trim($value);
        $controlPattern = $allowNewlines ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/';
        $length = self::textLength($value);
        if (
            $length < $minLength
            || $length > $maxLength
            || preg_match($controlPattern, $value) === 1
        ) {
            Response::error('validation_failed', 'The ' . $field . ' length is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

private static function textLength(string $value): int
    {
        if (function_exists('mb_strlen')) {
            return mb_strlen($value, 'UTF-8');
        }
        $length = preg_match_all('/./us', $value);
        return $length === false ? strlen($value) : $length;
    }

private static function rateLimited(RateLimitExceeded $exception, Request $request): never
    {
        header('Retry-After: ' . $exception->retryAfter);
        Response::error(
            'too_many_attempts',
            'You have reached the allowed publishing rate.',
            429,
            ['retryAfter' => $exception->retryAfter],
            $request->requestId,
        );
    }

}
