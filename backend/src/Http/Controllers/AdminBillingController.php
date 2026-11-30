<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\AdminBilling;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

final class AdminBillingController
{
    private const ROLES = ['admin', 'ellene'];

    public static function plans(Request $request): never
    {
        Guard::requireRole($request, self::ROLES);
        Response::json(['data' => AdminBilling::plans()], 200, $request->requestId);
    }

    public static function updatePlan(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, self::ROLES);
        Csrf::assertValid($request, $context['session']);
        if ($request->jsonError !== null) Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        if (!is_array($request->json) || array_is_list($request->json)) Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);

        $body = $request->json;
        $fields = ['amount', 'currency', 'interval', 'isActive'];
        if (array_diff(array_keys($body), $fields) !== [] || array_diff($fields, array_keys($body)) !== []) {
            Response::error('validation_failed', 'All supported plan fields are required.', 422, [], $request->requestId);
        }
        $code = $parameters['id'] ?? '';
        $amount = $body['amount'];
        $currency = $body['currency'];
        $interval = $body['interval'];
        $isActive = $body['isActive'];
        if (!in_array($code, ['monthly', 'annual'], true)
            || !is_string($amount)
            || preg_match('/\A(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?\z/D', $amount) !== 1
            || (float) $amount <= 0
            || $currency !== 'USD'
            || !in_array($interval, ['month', 'year'], true)
            || !is_bool($isActive)) {
            Response::error('validation_failed', 'The plan amount, currency, interval or active state is invalid.', 422, [], $request->requestId);
        }
        try {
            $plan = AdminBilling::updatePlan((int) $context['member']['id'], $code, number_format((float) $amount, 2, '.', ''), $currency, $interval, $isActive);
        } catch (RuntimeException $exception) {
            if ($exception->getMessage() === 'plan_not_found') Response::error('plan_not_found', 'The requested plan was not found.', 404, [], $request->requestId);
            throw $exception;
        }
        Response::json(['data' => $plan], 200, $request->requestId);
    }
}
