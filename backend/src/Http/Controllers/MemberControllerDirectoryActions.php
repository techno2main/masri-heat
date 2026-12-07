<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Members;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use PDOException;

trait MemberControllerDirectoryActions
{
/** @param array<string, string> $parameters */
    public static function index(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $query = self::queryText($request->query['q'] ?? '', 'q', 100, $request);
        $perPage = self::queryInteger($request->query['per_page'] ?? null, 'per_page', 20, 1, 50, $request);
        $maxPage = intdiv(PHP_INT_MAX - 1, $perPage) + 1;
        $page = self::queryInteger($request->query['page'] ?? null, 'page', 1, 1, $maxPage, $request);
        $result = Members::search($query, $page, $perPage, (int) $context['member']['id']);

        Response::json([
            'data' => $result['members'],
            'meta' => [
                'page' => $page,
                'perPage' => $perPage,
                'total' => $result['total'],
                'totalPages' => (int) ceil($result['total'] / $perPage),
            ],
        ], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function show(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        $identifier = trim($parameters['id'] ?? '');
        $member = $identifier === '' ? null : Members::find($identifier);
        if ($member === null) {
            Response::error('member_not_found', 'The requested member was not found.', 404, [], $request->requestId);
        }

        Response::json(['data' => $member], 200, $request->requestId);
    }

}
