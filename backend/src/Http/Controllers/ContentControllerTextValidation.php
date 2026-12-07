<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Gallery;
use App\Domain\Newsletters;
use App\Domain\Premium;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use InvalidArgumentException;
use PDOException;

trait ContentControllerTextValidation
{
private static function text(mixed $value, string $field, int $min, int $max, Request $request): string
    {
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }
        $value = trim($value);
        if (mb_strlen($value, 'UTF-8') < $min || mb_strlen($value, 'UTF-8') > $max
            || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' length is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

private static function optionalText(mixed $value, string $field, int $max, Request $request): string
    {
        if ($value === null) {
            return '';
        }
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8') || mb_strlen(trim($value), 'UTF-8') > $max
            || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' is invalid.', 422, [], $request->requestId);
        }
        return trim($value);
    }

private static function date(mixed $value, string $field, Request $request): string
    {
        if (!is_string($value) || preg_match('/\A\d{4}-\d{2}-\d{2}\z/D', $value) !== 1
            || !checkdate((int) substr($value, 5, 2), (int) substr($value, 8, 2), (int) substr($value, 0, 4))) {
            Response::error('validation_failed', 'The ' . $field . ' date must use YYYY-MM-DD.', 422, [], $request->requestId);
        }
        return $value;
    }

private static function integer(mixed $value, string $field, int $min, int $max, Request $request): int
    {
        if ((!is_string($value) && !is_int($value)) || preg_match('/\A[0-9]+\z/D', (string) $value) !== 1) {
            Response::error('validation_failed', 'The ' . $field . ' must be an integer.', 422, [], $request->requestId);
        }
        $parsed = filter_var($value, FILTER_VALIDATE_INT);
        if ($parsed === false || $parsed < $min || $parsed > $max) {
            Response::error('validation_failed', 'The ' . $field . ' is out of range.', 422, [], $request->requestId);
        }
        return $parsed;
    }

}
