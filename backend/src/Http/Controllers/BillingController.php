<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Billing;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

final class BillingController
{
    public static function plans(Request $request, array $parameters = []): never
    {
        Response::json(['data' => Billing::plans()], 200, $request->requestId);
    }

    public static function subscribe(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request);
        if (array_diff(array_keys($body), ['planCode']) !== [] || !is_string($body['planCode'] ?? null)) {
            Response::error('validation_failed', 'A valid planCode is required.', 422, [], $request->requestId);
        }
        try {
            $subscription = Billing::subscribe((int) $context['member']['id'], $body['planCode']);
            Response::json(['data' => $subscription], 201, $request->requestId);
        } catch (RuntimeException $exception) {
            if ($exception->getMessage() === 'already_subscribed') Response::error('already_subscribed', 'An active subscription already exists.', 409, [], $request->requestId);
            if ($exception->getMessage() === 'plan_not_found') Response::error('plan_not_found', 'The requested plan is unavailable.', 404, [], $request->requestId);
            throw $exception;
        }
    }

    public static function cancel(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $subscription = Billing::cancel((int) $context['member']['id']);
        if ($subscription === null) Response::error('subscription_not_found', 'No active subscription was found.', 404, [], $request->requestId);
        Response::json(['data' => ['cancelAtPeriodEnd' => true, 'currentPeriodEnd' => $subscription['currentPeriodEnd'], 'subscription' => $subscription]], 200, $request->requestId);
    }

    public static function current(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Billing::syncRole((int) $context['member']['id']);
        Response::json(['data' => Billing::current((int) $context['member']['id'])], 200, $request->requestId);
    }

    public static function purchases(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $page = self::integer($request->query['page'] ?? null, 1, 1000000, 1, $request);
        $perPage = self::integer($request->query['per_page'] ?? null, 1, 50, 20, $request);
        Response::json(['data' => Billing::purchases((int) $context['member']['id'], $page, $perPage), 'meta' => ['page' => $page, 'perPage' => $perPage]], 200, $request->requestId);
    }

    private static function body(Request $request): array
    {
        if ($request->jsonError !== null) Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        return $request->json;
    }

    private static function integer(mixed $value, int $min, int $max, int $default, Request $request): int
    {
        if ($value === null) return $default;
        $parsed = filter_var($value, FILTER_VALIDATE_INT);
        if ($parsed === false || $parsed < $min || $parsed > $max) Response::error('validation_failed', 'A pagination value is out of range.', 422, [], $request->requestId);
        return $parsed;
    }
}
