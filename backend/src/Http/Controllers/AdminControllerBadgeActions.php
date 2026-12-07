<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

trait AdminControllerBadgeActions
{
public static function badges(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        Response::json(['data' => Admin::badges()], 200, $request->requestId);
    }

public static function badgeLabels(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        Response::json(['data' => Admin::badgeCatalog()], 200, $request->requestId);
    }

public static function badgeCatalog(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        Response::json(['data' => Admin::badgeCatalog()], 200, $request->requestId);
    }

public static function createBadge(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::badgeInput(self::body($request, ['code', 'labelEn', 'labelFr', 'labelEs', 'sortOrder', 'active']), $request);
        $result = Admin::saveBadge(null, $body);
        if ($result === 'duplicate') Response::error('badge_code_taken', 'This badge code already exists.', 409, [], $request->requestId);
        Response::json(['data' => $result], 201, $request->requestId);
    }

public static function updateBadge(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $oldCode = $parameters['code'] ?? '';
        if (!is_string($oldCode) || preg_match('/\A[a-z][a-z0-9_-]{0,31}\z/D', $oldCode) !== 1) Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        $body = self::badgeInput(self::body($request, ['code', 'labelEn', 'labelFr', 'labelEs', 'sortOrder', 'active']), $request);
        $result = Admin::saveBadge($oldCode, $body);
        if ($result === 'not_found') Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        if ($result === 'duplicate') Response::error('badge_code_taken', 'This badge code already exists.', 409, [], $request->requestId);
        Response::json(['data' => $result], 200, $request->requestId);
    }

public static function deleteBadge(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $code = $parameters['code'] ?? '';
        if (!is_string($code) || preg_match('/\A[a-z][a-z0-9_-]{0,31}\z/D', $code) !== 1) Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        $result = Admin::deleteBadge($code);
        if ($result === 'not_found') Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        if ($result === 'in_use') Response::error('badge_in_use', 'Deactivate this badge instead; it is assigned to members.', 409, [], $request->requestId);
        Response::json(['data' => ['deleted' => true]], 200, $request->requestId);
    }

private static function badgeInput(array $body, Request $request): array
    {
        $code = $body['code'] ?? null;
        if (!is_string($code) || preg_match('/\A[a-z][a-z0-9_-]{0,31}\z/D', $code) !== 1) Response::error('validation_failed', 'Badge code must use lowercase letters, numbers, hyphens and underscores.', 422, [], $request->requestId);
        $labels = [];
        foreach (['labelEn', 'labelFr', 'labelEs'] as $field) {
            $value = $body[$field] ?? null;
            if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value), 'UTF-8') > 80) Response::error('validation_failed', 'Each badge needs an English, French and Spanish label (80 characters maximum).', 422, [], $request->requestId);
            $labels[$field] = trim($value);
        }
        $sortOrder = $body['sortOrder'] ?? null;
        if (!is_int($sortOrder) || $sortOrder < 0 || $sortOrder > 65535) Response::error('validation_failed', 'Badge order must be a positive number.', 422, [], $request->requestId);
        $active = $body['active'] ?? null;
        if (!is_bool($active)) Response::error('validation_failed', 'Badge active must be a boolean.', 422, [], $request->requestId);
        return ['code' => $code, ...$labels, 'sortOrder' => $sortOrder, 'active' => $active];
    }

}
