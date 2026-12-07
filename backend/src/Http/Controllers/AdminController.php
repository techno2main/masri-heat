<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

final class AdminController
{
    public static function badges(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        Response::json(['data' => Admin::badges()], 200, $request->requestId);
    }

    public static function badgeLabels(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        Response::json(['data' => Admin::badgeCatalog()], 200, $request->requestId);
    }

    public static function badgeCatalog(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        Response::json(['data' => Admin::badgeCatalog()], 200, $request->requestId);
    }

    public static function createBadge(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::badgeInput(self::body($request, ['code', 'labelEn', 'labelFr', 'labelEs', 'sortOrder', 'active']), $request);
        $result = Admin::saveBadge(null, $body);
        if ($result === 'duplicate') Response::error('badge_code_taken', 'This badge code already exists.', 409, [], $request->requestId);
        Response::json(['data' => $result], 201, $request->requestId);
    }

    public static function updateBadge(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $oldCode = $parameters['code'] ?? '';
        if (!is_string($oldCode) || preg_match('/\A[a-z][a-z0-9_-]{0,31}\z/D', $oldCode) !== 1) Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        $body = self::badgeInput(self::body($request, ['code', 'labelEn', 'labelFr', 'labelEs', 'sortOrder', 'active']), $request);
        $result = Admin::saveBadge($oldCode, $body);
        if ($result === 'not_found') Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        if ($result === 'duplicate') Response::error('badge_code_taken', 'This badge code already exists.', 409, [], $request->requestId);
        Response::json(['data' => $result], 200, $request->requestId);
    }

    public static function deleteBadge(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $code = $parameters['code'] ?? '';
        if (!is_string($code) || preg_match('/\A[a-z][a-z0-9_-]{0,31}\z/D', $code) !== 1) Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        $result = Admin::deleteBadge($code);
        if ($result === 'not_found') Response::error('badge_not_found', 'The badge was not found.', 404, [], $request->requestId);
        if ($result === 'in_use') Response::error('badge_in_use', 'Deactivate this badge instead; it is assigned to members.', 409, [], $request->requestId);
        Response::json(['data' => ['deleted' => true]], 200, $request->requestId);
    }

    private static function badgeInput(array $body, Request $request): array
    {
        $code = $body['code'] ?? null;
        if (!is_string($code) || preg_match('/\A[a-z][a-z0-9_-]{0,31}\z/D', $code) !== 1) Response::error('validation_failed', 'Badge code must use lowercase letters, numbers, hyphens and underscores.', 422, [], $request->requestId);
        $labels = [];
        foreach (['labelEn', 'labelFr', 'labelEs'] as $field) {
            $value = $body[$field] ?? null;
            if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value), 'UTF-8') > 80) Response::error('validation_failed', 'Each badge needs an English, French and Spanish label (80 characters maximum).', 422, [], $request->requestId);
            $labels[$field] = trim($value);
        }
        $sortOrder = $body['sortOrder'] ?? null;
        if (!is_int($sortOrder) || $sortOrder < 0 || $sortOrder > 65535) Response::error('validation_failed', 'Badge order must be a positive number.', 422, [], $request->requestId);
        $active = $body['active'] ?? null;
        if (!is_bool($active)) Response::error('validation_failed', 'Badge active must be a boolean.', 422, [], $request->requestId);
        return ['code' => $code, ...$labels, 'sortOrder' => $sortOrder, 'active' => $active];
    }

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

    public static function moderationPosts(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        $status = $request->query['status'] ?? '';
        if (!is_string($status) || !in_array($status, ['', 'all', 'pending', 'published', 'hidden', 'removed'], true)) Response::error('validation_failed', 'The moderation status is invalid.', 422, [], $request->requestId);
        $category = $request->query['category'] ?? '';
        if (!is_string($category) || !in_array($category, ['', 'discussion', 'fanart', 'live', 'ai'], true)) Response::error('validation_failed', 'The post category filter is invalid.', 422, [], $request->requestId);
        $filters = [
            'status' => in_array($status, ['', 'all'], true) ? '' : $status,
            'category' => $category,
            'id' => self::queryText($request->query['id'] ?? null, 32, 'id', $request),
            'q' => self::queryText($request->query['q'] ?? null, 100, 'q', $request),
            'from' => self::auditDate($request->query['from'] ?? null, 'from', $request),
            'to' => self::auditDate($request->query['to'] ?? null, 'to', $request),
        ];
        if ($filters['from'] !== '' && $filters['to'] !== '' && $filters['from'] > $filters['to']) Response::error('validation_failed', 'The moderation date range is invalid.', 422, [], $request->requestId);
        [$page, $perPage] = self::pagination($request);
        $result = Admin::moderationQueue($filters, $page, $perPage);
        Response::json(['data' => $result['posts'], 'meta' => ['page' => $page, 'perPage' => $perPage, 'total' => $result['total'], 'totalPages' => (int) ceil($result['total'] / $perPage)]], 200, $request->requestId);
    }

    public static function moderationComments(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        $status = $request->query['status'] ?? '';
        if (!is_string($status) || !in_array($status, ['', 'all', 'pending', 'published', 'hidden', 'removed'], true)) Response::error('validation_failed', 'The moderation status is invalid.', 422, [], $request->requestId);
        $module = $request->query['module'] ?? '';
        if (!is_string($module) || !in_array($module, ['', 'wall'], true)) Response::error('validation_failed', 'The comment module filter is invalid.', 422, [], $request->requestId);
        $filters = [
            'status' => in_array($status, ['', 'all'], true) ? '' : $status,
            'module' => $module,
            'id' => self::queryText($request->query['id'] ?? null, 32, 'id', $request),
            'author' => self::queryText($request->query['author'] ?? null, 100, 'author', $request),
            'post' => self::queryText($request->query['post'] ?? null, 32, 'post', $request),
            'q' => self::queryText($request->query['q'] ?? null, 100, 'q', $request),
            'from' => self::auditDate($request->query['from'] ?? null, 'from', $request),
            'to' => self::auditDate($request->query['to'] ?? null, 'to', $request),
        ];
        if ($filters['from'] !== '' && $filters['to'] !== '' && $filters['from'] > $filters['to']) Response::error('validation_failed', 'The moderation date range is invalid.', 422, [], $request->requestId);
        [$page, $perPage] = self::pagination($request);
        $result = Admin::moderationComments($filters, $page, $perPage);
        Response::json(['data' => $result['comments'], 'meta' => ['page' => $page, 'perPage' => $perPage, 'total' => $result['total'], 'totalPages' => (int) ceil($result['total'] / $perPage)]], 200, $request->requestId);
    }

    public static function moderationHistory(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        $type = $request->query['type'] ?? null;
        if (!is_string($type) || !in_array($type, ['post', 'comment'], true)) Response::error('validation_failed', 'The moderation target type is invalid.', 422, [], $request->requestId);
        $publicId = self::queryText($request->query['id'] ?? null, 32, 'id', $request);
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $publicId) !== 1) Response::error('validation_failed', 'A moderation target id is required.', 422, [], $request->requestId);
        [$page, $perPage] = self::pagination($request);
        $result = Admin::moderationHistory($type, $publicId, $page, $perPage);
        if ($result === null) Response::error('not_found', 'The requested moderation target was not found.', 404, [], $request->requestId);
        Response::json(['data' => $result['entries'], 'meta' => ['page' => $page, 'perPage' => $perPage, 'total' => $result['total'], 'totalPages' => max(1, (int) ceil($result['total'] / $perPage))]], 200, $request->requestId);
    }

    public static function moderatePost(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['action', 'reason']);
        $action = $body['action'] ?? null;
        if (!is_string($action) || !in_array($action, ['hide', 'restore', 'remove'], true)) Response::error('validation_failed', 'The moderation action is invalid.', 422, [], $request->requestId);
        $reason = $body['reason'] ?? null;
        if (!is_string($reason) || trim($reason) === '' || mb_strlen(trim($reason), 'UTF-8') > 1000 || preg_match('/[\x00-\x1F\x7F]/', $reason) === 1) Response::error('validation_failed', 'A moderation reason is required and must be valid.', 422, [], $request->requestId);
        $result = Admin::moderatePost(self::publicId($parameters['id'] ?? '', $request), (int) $context['member']['id'], (string) ($request->ip ?? ''), $action, trim($reason));
        if ($result === 'not_found') Response::error('post_not_found', 'The requested post was not found.', 404, [], $request->requestId);
        Response::json(['data' => $result], 200, $request->requestId);
    }

    public static function moderateComment(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['action', 'reason']);
        $action = $body['action'] ?? null;
        if (!is_string($action) || !in_array($action, ['hide', 'restore', 'remove'], true)) Response::error('validation_failed', 'The moderation action is invalid.', 422, [], $request->requestId);
        $reason = $body['reason'] ?? null;
        if (!is_string($reason) || trim($reason) === '' || mb_strlen(trim($reason), 'UTF-8') > 1000 || preg_match('/[\x00-\x1F\x7F]/', $reason) === 1) Response::error('validation_failed', 'A moderation reason is required and must be valid.', 422, [], $request->requestId);
        $result = Admin::moderateComment(self::publicId($parameters['id'] ?? '', $request), (int) $context['member']['id'], (string) ($request->ip ?? ''), $action, trim($reason));
        if ($result === 'not_found') Response::error('comment_not_found', 'The requested comment was not found.', 404, [], $request->requestId);
        Response::json(['data' => $result], 200, $request->requestId);
    }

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

    private static function body(Request $request, array $allowed): array
    {
        if ($request->jsonError !== null) Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        $unknown = array_values(array_diff(array_map('strval', array_keys($request->json)), $allowed));
        if ($unknown !== []) Response::error('validation_failed', 'The request contains unsupported fields.', 422, ['unknownFields' => $unknown], $request->requestId);
        return $request->json;
    }

    private static function queryText(mixed $value, int $max, string $field, Request $request): string
    {
        if ($value === null) return '';
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8') || mb_strlen($value, 'UTF-8') > $max) Response::error('validation_failed', 'The ' . $field . ' filter is invalid.', 422, [], $request->requestId);
        return trim($value);
    }

    private static function pagination(Request $request): array
    {
        $page = self::integer($request->query['page'] ?? null, 1, 1000000, 1, $request);
        $perPage = self::integer($request->query['per_page'] ?? null, 1, 100, 20, $request);
        return [$page, $perPage];
    }

    private static function integer(mixed $value, int $min, int $max, int $default, Request $request): int
    {
        if ($value === null) return $default;
        $parsed = filter_var($value, FILTER_VALIDATE_INT);
        if ($parsed === false || $parsed < $min || $parsed > $max) Response::error('validation_failed', 'A pagination value is out of range.', 422, [], $request->requestId);
        return $parsed;
    }

    private static function publicId(string $id, Request $request): string
    {
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $id) !== 1) Response::error('member_not_found', 'The requested resource was not found.', 404, [], $request->requestId);
        return $id;
    }

    private static function dateTime(mixed $value, Request $request): ?string
    {
        if ($value === null || $value === '') return null;
        if (!is_string($value) || preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?\z/D', $value) !== 1) Response::error('validation_failed', 'expiresAt must be an ISO-8601 datetime.', 422, [], $request->requestId);
        try { return (new \DateTimeImmutable($value, new \DateTimeZone('UTC')))->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s'); }
        catch (\Throwable) { Response::error('validation_failed', 'expiresAt must be a valid datetime.', 422, [], $request->requestId); }
    }

    private static function auditDate(mixed $value, string $field, Request $request): string
    {
        if ($value === null || $value === '') return '';
        if (!is_string($value) || preg_match('/\A\d{4}-\d{2}-\d{2}\z/D', $value) !== 1) {
            Response::error('validation_failed', 'The audit ' . $field . ' date is invalid.', 422, [], $request->requestId);
        }
        [$year, $month, $day] = array_map('intval', explode('-', $value));
        if (!checkdate($month, $day, $year)) {
            Response::error('validation_failed', 'The audit ' . $field . ' date is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }
}
