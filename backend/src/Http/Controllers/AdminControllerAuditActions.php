<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

trait AdminControllerAuditActions
{
public static function audit(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        [$page, $perPage] = self::pagination($request);
        $filters = [
            'actor' => self::queryText($request->query['actor'] ?? null, 32, 'actor', $request),
            'action' => self::queryText($request->query['action'] ?? null, 64, 'action', $request),
            'targetType' => self::queryText($request->query['target_type'] ?? null, 32, 'target_type', $request),
            'from' => self::auditDate($request->query['from'] ?? null, 'from', $request),
            'to' => self::auditDate($request->query['to'] ?? null, 'to', $request),
        ];
        if ($filters['from'] !== '' && $filters['to'] !== '' && $filters['from'] > $filters['to']) {
            Response::error('validation_failed', 'The audit date range is invalid.', 422, [], $request->requestId);
        }
        $result = Admin::auditLog($page, $perPage, $filters);
        Response::json(['data' => $result['entries'], 'meta' => ['page' => $page, 'perPage' => $perPage, 'total' => $result['total'], 'totalPages' => max(1, (int) ceil($result['total'] / $perPage))]], 200, $request->requestId);
    }

}
