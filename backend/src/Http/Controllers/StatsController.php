<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Stats;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;

final class StatsController
{
    public static function admin(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        Response::json(['data' => Stats::admin()], 200, $request->requestId);
    }

    public static function stats(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        Response::json(['data' => Stats::public()], 200, $request->requestId, ['Cache-Control' => 'private, max-age=30']);
    }

    public static function home(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $data = Stats::home((int) $context['member']['id'], (string) $context['member']['role']);
        Response::json(['data' => $data], 200, $request->requestId, ['Cache-Control' => 'private, max-age=30']);
    }
}
