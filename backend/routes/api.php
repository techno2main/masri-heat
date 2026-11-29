<?php

declare(strict_types=1);

use App\Http\Request;
use App\Http\Response;

/**
 * Route table: [HTTP method, path pattern, handler, optional guard].
 * Handlers and guards receive the Request and an associative parameter array.
 * Public routes are registered here before protected application routes.
 *
 * @return list<array{0: string, 1: string, 2: callable, 3?: ?callable}>
 */
return [
    [
        'GET',
        '/health',
        static function (Request $request, array $parameters): never {
            Response::json([
                'data' => [
                    'status' => 'ok',
                    'version' => 'v1',
                    'time' => gmdate('Y-m-d\\TH:i:s\\Z'),
                ],
            ], 200, $request->requestId);
        },
    ],
];
