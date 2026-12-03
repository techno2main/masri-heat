<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Stats;
use App\Auth\Csrf;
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
        Response::json(['data' => $data], 200, $request->requestId, ['Cache-Control' => 'private, no-store']);
    }

    public static function saveHomeTabs(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        if ($request->jsonError !== null || !is_array($request->json) || array_is_list($request->json) || !isset($request->json['tabs']) || !is_array($request->json['tabs']) || !array_is_list($request->json['tabs'])) {
            Response::error('validation_failed', 'A list of home tabs is required.', 422, [], $request->requestId);
        }
        // Accept the retired ID during the transition; Stats canonicalizes it to "ellene".
        $allowed = ['wall', 'ellene', 'sanctuary', 'newsletters', 'members', 'events', 'gallery', 'shop', 'oracle', 'membership'];
        $tabs = $request->json['tabs'];
        if (count($tabs) > 5 || count(array_unique($tabs)) !== count($tabs) || array_filter($tabs, static fn ($tab): bool => !is_string($tab) || !in_array($tab, $allowed, true)) !== []) {
            Response::error('validation_failed', 'Choose up to five valid home tabs.', 422, [], $request->requestId);
        }
        Response::json(['data' => Stats::saveHomeTabs($tabs)], 200, $request->requestId);
    }
}
