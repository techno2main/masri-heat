<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Admin;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

trait AdminControllerModerationActions
{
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

}
