<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

trait AdminControllerMemberActions
{
public static function members(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        $status = $request->query['status'] ?? null;
        if ($status !== null && (!is_string($status) || !in_array($status, ['active', 'suspended', 'removed'], true))) Response::error('validation_failed', 'The status filter is invalid.', 422, [], $request->requestId);
        $search = self::queryText($request->query['q'] ?? null, 100, 'q', $request);
        [$page, $perPage] = self::pagination($request);
        $result = Admin::members($status, $search, $page, $perPage);
        Response::json(['data' => $result['members'], 'meta' => ['page' => $page, 'perPage' => $perPage, 'total' => $result['total'], 'totalPages' => (int) ceil($result['total'] / $perPage)]], 200, $request->requestId);
    }

public static function createMember(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['name', 'email', 'country']);
        $name = $body['name'] ?? null;
        $email = $body['email'] ?? null;
        $country = $body['country'] ?? null;
        if (!is_string($name) || trim($name) === '' || mb_strlen(trim($name), 'UTF-8') > 50 || preg_match('/[\x00-\x1F\x7F]/', $name) === 1) Response::error('validation_failed', 'A valid display name is required.', 422, [], $request->requestId);
        if (!is_string($email) || strlen(trim($email)) > 190 || filter_var(trim($email), FILTER_VALIDATE_EMAIL) === false) Response::error('validation_failed', 'A valid email address is required.', 422, [], $request->requestId);
        if (!is_string($country) || trim($country) === '' || mb_strlen(trim($country), 'UTF-8') > 60 || preg_match('/[\x00-\x1F\x7F]/', $country) === 1) Response::error('validation_failed', 'A valid country is required.', 422, [], $request->requestId);
        $result = Admin::createMember(trim($name), strtolower(trim($email)), trim($country), (int) $context['member']['id'], (string) ($request->ip ?? ''));
        if ($result === 'email_taken') Response::error('member_email_taken', 'This email address is already associated with an account.', 409, [], $request->requestId);
        Response::json(['data' => $result], 201, $request->requestId);
    }

public static function member(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        $publicId = self::publicId($parameters['id'] ?? '', $request);
        $member = Admin::memberForAdmin($publicId);
        if ($member === null) Response::error('member_not_found', 'The requested member was not found.', 404, [], $request->requestId);
        Response::json(['data' => $member], 200, $request->requestId);
    }

public static function updateMember(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $publicId = self::publicId($parameters['id'] ?? '', $request);
        $body = self::body($request, ['status', 'role', 'badges', 'premiumOverride']);
        if ($body === []) Response::error('validation_failed', 'At least one member field is required.', 422, [], $request->requestId);
        $changes = [];
        if (array_key_exists('status', $body)) {
            if (!is_string($body['status']) || !in_array($body['status'], ['active', 'suspended', 'removed'], true)) Response::error('validation_failed', 'The member status is invalid.', 422, [], $request->requestId);
            $changes['status'] = $body['status'];
        }
        if (array_key_exists('role', $body)) {
            if (!is_string($body['role']) || !in_array($body['role'], ['member', 'admin'], true)) Response::error('validation_failed', 'The member role is invalid. Premium is managed by subscription or by an Ellene override.', 422, [], $request->requestId);
            $changes['role'] = $body['role'];
        }
        if (array_key_exists('premiumOverride', $body)) {
            if (!is_bool($body['premiumOverride'])) Response::error('validation_failed', 'premiumOverride must be a boolean.', 422, [], $request->requestId);
            $changes['premiumOverride'] = $body['premiumOverride'];
        }
        if (array_key_exists('badges', $body)) {
            if (!is_array($body['badges']) || !array_is_list($body['badges']) || count($body['badges']) > 32) Response::error('validation_failed', 'Badges must be a list of badge codes.', 422, [], $request->requestId);
            foreach ($body['badges'] as $badge) {
                if (!is_string($badge) || preg_match('/\A[a-z][a-z0-9_-]{0,31}\z/D', $badge) !== 1) Response::error('validation_failed', 'A badge code is invalid.', 422, [], $request->requestId);
            }
            if (count(array_unique($body['badges'])) !== count($body['badges'])) Response::error('validation_failed', 'Badge codes must be unique.', 422, [], $request->requestId);
            $changes['badges'] = $body['badges'];
        }
        try {
            $result = Admin::updateMember($publicId, (int) $context['member']['id'], (string) $context['member']['role'], (string) ($request->ip ?? ''), $changes);
        } catch (RuntimeException $exception) {
            if ($exception->getMessage() === 'invalid_badge') Response::error('validation_failed', 'One or more badge codes do not exist.', 422, [], $request->requestId);
            throw $exception;
        }
        if ($result === 'not_found') Response::error('member_not_found', 'The requested member was not found.', 404, [], $request->requestId);
        if ($result === 'cannot_modify_self') Response::error('cannot_modify_self', 'An administrator cannot modify their own account here.', 409, [], $request->requestId);
        if ($result === 'cannot_modify_ellene') Response::error('cannot_modify_ellene', 'The Ellene account is protected.', 409, [], $request->requestId);
        if ($result === 'staff_member_protected') Response::error('staff_member_protected', 'Only an administrator can manage staff accounts.', 403, [], $request->requestId);
        if ($result === 'role_change_forbidden') Response::error('role_change_forbidden', 'The requested role change is not allowed.', 403, [], $request->requestId);
        if ($result === 'premium_role_managed') Response::error('premium_role_managed', 'The Premium role is managed by subscriptions.', 409, [], $request->requestId);
        if ($result === 'premium_override_forbidden') Response::error('premium_override_forbidden', 'Only Ellene can grant or revoke a manual Premium override.', 403, [], $request->requestId);
        if ($result === 'premium_override_target_forbidden') Response::error('premium_override_target_forbidden', 'A manual Premium override can only be granted to a non-staff member.', 409, [], $request->requestId);
        if ($result === 'premium_override_managed') Response::error('premium_override_managed', 'Only Ellene can revoke this Premium override before the role can change.', 409, [], $request->requestId);
        if ($result === 'subscription_role_managed') Response::error('subscription_role_managed', 'An active subscription controls this member role.', 409, [], $request->requestId);
        Response::json(['data' => $result], 200, $request->requestId);
    }

}
