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

trait ContentControllerIdentifiers
{
private static function optionalPublicId(mixed $value, string $field, Request $request): ?string
    {
        if ($value === null) {
            return null;
        }
        if (!is_string($value) || preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}\z/D', $value) !== 1) {
            Response::error('validation_failed', 'The ' . $field . ' is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

private static function requiredPublicId(mixed $value, string $field, Request $request): string
    {
        $id = self::optionalPublicId($value, $field, $request);
        if ($id === null) {
            Response::error('validation_failed', 'The ' . $field . ' is required.', 422, [], $request->requestId);
        }
        return $id;
    }

private static function optionalSlug(mixed $value, Request $request): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value) || preg_match('/\A[a-z0-9][a-z0-9-]{0,39}\z/D', $value) !== 1) {
            Response::error('validation_failed', 'The collection slug is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

private static function queryText(mixed $value, string $field, int $max, Request $request): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value) || mb_strlen($value, 'UTF-8') > $max
            || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' filter is invalid.', 422, [], $request->requestId);
        }
        return trim($value);
    }

/** @return array{int, int} */
    private static function pagination(Request $request): array
    {
        $page = self::integer($request->query['page'] ?? 1, 'page', 1, 1000000, $request);
        $perPage = self::integer($request->query['per_page'] ?? 20, 'per_page', 1, 50, $request);
        return [$page, $perPage];
    }

private static function pathId(array $parameters, Request $request): string
    {
        $id = $parameters['id'] ?? '';
        if (preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}\z/D', $id) !== 1) {
            Response::error('not_found', 'The requested resource was not found.', 404, [], $request->requestId);
        }
        return $id;
    }

}
