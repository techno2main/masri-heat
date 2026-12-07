<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Members;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use PDOException;

trait MemberControllerRequestValidation
{
private static function queryText(mixed $value, string $field, int $maxLength, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('validation_failed', 'The ' . $field . ' parameter must be text.', 422, [], $request->requestId);
        }
        $value = trim($value);
        if (self::textLength($value) > $maxLength || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' parameter is too long or contains control characters.', 422, [], $request->requestId);
        }
        return $value;
    }

private static function queryInteger(
        mixed $value,
        string $field,
        int $default,
        int $min,
        int $max,
        Request $request,
    ): int
    {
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
        if (!is_array($request->json)) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }
        return $request->json;
    }

private static function boundedText(
        mixed $value,
        string $field,
        int $minLength,
        int $maxLength,
        bool $allowEmpty,
        Request $request,
    ): string {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }
        if (function_exists('mb_check_encoding') && !mb_check_encoding($value, 'UTF-8')) {
            Response::error('validation_failed', 'The ' . $field . ' must use valid UTF-8.', 422, [], $request->requestId);
        }

        $value = trim($value);
        $length = self::textLength($value);
        if (
            (!$allowEmpty && $length === 0)
            || $length < $minLength
            || $length > $maxLength
            || preg_match('/[\x00-\x1F\x7F]/', $value) === 1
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

}
