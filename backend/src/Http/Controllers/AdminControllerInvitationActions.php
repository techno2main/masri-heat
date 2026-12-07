<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

trait AdminControllerInvitationActions
{
public static function invitations(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        [$page, $perPage] = self::pagination($request);
        $result = Admin::invitations($page, $perPage);
        Response::json(['data' => $result['invitations'], 'meta' => ['page' => $page, 'perPage' => $perPage, 'total' => $result['total'], 'totalPages' => max(1, (int) ceil($result['total'] / $perPage))]], 200, $request->requestId);
    }

public static function createInvitation(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['code', 'maxUses', 'expiresAt', 'recipientEmail']);
        $code = $body['code'] ?? null;
        if ($code !== null && (!is_string($code) || preg_match('/\A[A-Za-z0-9]{4,8}(?:-[A-Za-z0-9]{4,8})?\z/D', $code) !== 1)) Response::error('validation_failed', 'Invitation code must contain 4 to 8 characters, optionally in two groups.', 422, [], $request->requestId);
        $maxUses = $body['maxUses'] ?? null;
        if ($maxUses !== null && (!is_int($maxUses) || $maxUses < 1 || $maxUses > 65535)) Response::error('validation_failed', 'maxUses must be an integer from 1 to 65535.', 422, [], $request->requestId);
        $recipientEmail = $body['recipientEmail'] ?? null;
        if ($recipientEmail !== null && (!is_string($recipientEmail) || filter_var(trim($recipientEmail), FILTER_VALIDATE_EMAIL) === false || strlen($recipientEmail) > 190)) Response::error('validation_failed', 'recipientEmail must be a valid email address.', 422, [], $request->requestId);
        if ($recipientEmail !== null) {
            if ($maxUses !== null && $maxUses !== 1) Response::error('validation_failed', 'Recipient-bound invitation codes can only be used once.', 422, [], $request->requestId);
            $maxUses = 1;
            $recipientEmail = strtolower(trim($recipientEmail));
        }
        $expiresAt = self::dateTime($body['expiresAt'] ?? null, $request);
        if ($expiresAt !== null && strtotime($expiresAt . ' UTC') <= time()) Response::error('validation_failed', 'expiresAt must be in the future.', 422, [], $request->requestId);
        try {
            $item = Admin::createInvitation((int) $context['member']['id'], $maxUses, $expiresAt, (string) ($request->ip ?? ''), $code, $recipientEmail);
        } catch (RuntimeException $exception) {
            if ($exception->getMessage() === 'invitation_code_taken') Response::error('invitation_code_taken', 'That invitation code already exists.', 409, [], $request->requestId);
            throw $exception;
        }
        Response::json(['data' => $item], 201, $request->requestId);
    }

public static function markInvitationSent(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $id = filter_var($parameters['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false || Admin::invitation((int) $id) === null) Response::error('invitation_not_found', 'The requested invitation was not found.', 404, [], $request->requestId);
        if (!Admin::markInvitationSent((int) $id, (int) $context['member']['id'], (string) ($request->ip ?? ''))) Response::error('invitation_not_actionable', 'This invitation cannot be marked as sent in its current state.', 409, [], $request->requestId);
        Response::json(['data' => Admin::invitation((int) $id)], 200, $request->requestId);
    }

public static function markInvitationReminded(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $id = filter_var($parameters['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false || Admin::invitation((int) $id) === null) Response::error('invitation_not_found', 'The requested invitation was not found.', 404, [], $request->requestId);
        if (!Admin::markInvitationReminded((int) $id, (int) $context['member']['id'], (string) ($request->ip ?? ''))) Response::error('invitation_not_actionable', 'This invitation cannot be reminded in its current state.', 409, [], $request->requestId);
        Response::json(['data' => Admin::invitation((int) $id)], 200, $request->requestId);
    }

public static function revokeInvitation(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $id = filter_var($parameters['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false || !Admin::revokeInvitation((int) $id, (int) $context['member']['id'], (string) ($request->ip ?? ''))) Response::error('invitation_not_found', 'The requested invitation was not found.', 404, [], $request->requestId);
        Response::noContent($request->requestId);
    }

}
