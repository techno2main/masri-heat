<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Notifications;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;

final class NotificationController
{
    /** @param array<string, string> $parameters */
    public static function index(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $unreadValue = $request->query['unread'] ?? null;
        if ($unreadValue !== null) {
            if (
                (!is_string($unreadValue) && !is_int($unreadValue))
                || !in_array((string) $unreadValue, ['0', '1'], true)
            ) {
                Response::error('validation_failed', 'The unread parameter must be 0 or 1.', 422, [], $request->requestId);
            }
        }
        $unreadOnly = (string) $unreadValue === '1';
        $perPage = self::queryInteger($request->query['per_page'] ?? null, 'per_page', 20, 1, 50, $request);
        $maxPage = intdiv(PHP_INT_MAX - 1, $perPage) + 1;
        $page = self::queryInteger($request->query['page'] ?? null, 'page', 1, 1, $maxPage, $request);

        $result = Notifications::inbox(
            (int) $context['member']['id'],
            $unreadOnly,
            $page,
            $perPage,
        );
        Response::json([
            'data' => $result['notifications'],
            'meta' => [
                'page' => $page,
                'perPage' => $perPage,
                'total' => $result['total'],
                'totalPages' => (int) ceil($result['total'] / $perPage),
                'unread' => $result['unread'],
                'sections' => Notifications::sectionCounts((int) $context['member']['id'], (string) $context['member']['role']),
            ],
        ], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function markRead(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $publicId = $parameters['id'] ?? '';
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $publicId) !== 1) {
            Response::error('notification_not_found', 'The requested notification was not found.', 404, [], $request->requestId);
        }
        if (!Notifications::markRead((int) $context['member']['id'], $publicId)) {
            Response::error('notification_not_found', 'The requested notification was not found.', 404, [], $request->requestId);
        }
        Response::json([
            'data' => ['unread' => Notifications::unreadCount((int) $context['member']['id'])],
        ], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function markAllRead(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $unread = Notifications::markAllRead((int) $context['member']['id']);
        Response::json(['data' => ['unread' => $unread]], 200, $request->requestId);
    }

    private static function queryInteger(
        mixed $value,
        string $field,
        int $default,
        int $min,
        int $max,
        Request $request,
    ): int {
        if ($value === null || $value === '') {
            return $default;
        }
        if ((!is_string($value) && !is_int($value)) || preg_match('/\A[0-9]+\z/D', (string) $value) !== 1) {
            Response::error('validation_failed', 'The ' . $field . ' parameter must be a positive integer.', 422, [], $request->requestId);
        }
        $integer = filter_var($value, FILTER_VALIDATE_INT);
        if ($integer === false || $integer < $min || $integer > $max) {
            Response::error('validation_failed', 'The ' . $field . ' parameter is out of range.', 422, [], $request->requestId);
        }
        return $integer;
    }
}
