<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

trait AdminControllerRequestValidation
{
private static function body(Request $request, array $allowed): array
    {
        if ($request->jsonError !== null) Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        $unknown = array_values(array_diff(array_map('strval', array_keys($request->json)), $allowed));
        if ($unknown !== []) Response::error('validation_failed', 'The request contains unsupported fields.', 422, ['unknownFields' => $unknown], $request->requestId);
        return $request->json;
    }

private static function queryText(mixed $value, int $max, string $field, Request $request): string
    {
        if ($value === null) return '';
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8') || mb_strlen($value, 'UTF-8') > $max) Response::error('validation_failed', 'The ' . $field . ' filter is invalid.', 422, [], $request->requestId);
        return trim($value);
    }

private static function pagination(Request $request): array
    {
        $page = self::integer($request->query['page'] ?? null, 1, 1000000, 1, $request);
        $perPage = self::integer($request->query['per_page'] ?? null, 1, 100, 20, $request);
        return [$page, $perPage];
    }

private static function integer(mixed $value, int $min, int $max, int $default, Request $request): int
    {
        if ($value === null) return $default;
        $parsed = filter_var($value, FILTER_VALIDATE_INT);
        if ($parsed === false || $parsed < $min || $parsed > $max) Response::error('validation_failed', 'A pagination value is out of range.', 422, [], $request->requestId);
        return $parsed;
    }

private static function publicId(string $id, Request $request): string
    {
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $id) !== 1) Response::error('member_not_found', 'The requested resource was not found.', 404, [], $request->requestId);
        return $id;
    }

private static function dateTime(mixed $value, Request $request): ?string
    {
        if ($value === null || $value === '') return null;
        if (!is_string($value) || preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?\z/D', $value) !== 1) Response::error('validation_failed', 'expiresAt must be an ISO-8601 datetime.', 422, [], $request->requestId);
        try { return (new \DateTimeImmutable($value, new \DateTimeZone('UTC')))->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s'); }
        catch (\Throwable) { Response::error('validation_failed', 'expiresAt must be a valid datetime.', 422, [], $request->requestId); }
    }

private static function auditDate(mixed $value, string $field, Request $request): string
    {
        if ($value === null || $value === '') return '';
        if (!is_string($value) || preg_match('/\A\d{4}-\d{2}-\d{2}\z/D', $value) !== 1) {
            Response::error('validation_failed', 'The audit ' . $field . ' date is invalid.', 422, [], $request->requestId);
        }
        [$year, $month, $day] = array_map('intval', explode('-', $value));
        if (!checkdate($month, $day, $year)) {
            Response::error('validation_failed', 'The audit ' . $field . ' date is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

}
