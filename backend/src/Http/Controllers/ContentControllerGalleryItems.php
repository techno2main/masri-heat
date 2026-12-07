<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Gallery;
use App\Domain\Newsletters;
use App\Domain\Premium;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use InvalidArgumentException;
use PDOException;

trait ContentControllerGalleryItems
{
/** @param array<string, string> $parameters */
    public static function updateSanctuaryItem(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['title', 'description', 'tool', 'category', 'collection']);
        $category = self::optionalSlug($body['category'] ?? null, $request);
        if ($category === null) Response::error('validation_failed', 'A category is required.', 422, [], $request->requestId);
        $collection = self::optionalSlug($body['collection'] ?? null, $request);
        try {
            $saved = Gallery::updateSanctuaryItem(self::pathId($parameters, $request), [
                'title' => self::text($body['title'] ?? null, 'title', 1, 160, $request),
                'description' => self::text($body['description'] ?? null, 'description', 1, 5000, $request),
                'tool' => self::optionalText($body['tool'] ?? '', 'tool', 120, $request),
                'category' => $category,
                'collection' => $collection,
            ], (int) $context['member']['id']);
        } catch (InvalidArgumentException $error) {
            Response::error('validation_failed', $error->getMessage(), 422, [], $request->requestId);
        }
        if (!$saved) Response::error('not_found', 'The published creation was not found.', 404, [], $request->requestId);
        Response::json(['data' => ['saved' => true]], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function gallery(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        $section = self::queryText($request->query['section'] ?? 'gallery', 'section', 20, $request) ?? 'gallery';
        if (!in_array($section, ['gallery', 'sanctuary'], true)) Response::error('validation_failed', 'The gallery section is invalid.', 422, [], $request->requestId);
        if ($section === 'sanctuary') Guard::requireRole($request, ['premium', 'admin', 'ellene']);
        $category = self::queryText($request->query['category'] ?? null, 'category', 40, $request);
        $collection = self::queryText($request->query['collection'] ?? null, 'collection', 40, $request);
        $type = self::queryText($request->query['type'] ?? null, 'type', 10, $request);
        if ($type !== null && !in_array($type, ['image', 'video'], true)) {
            Response::error('validation_failed', 'The gallery media type is invalid.', 422, [], $request->requestId);
        }
        [$page, $perPage] = self::pagination($request);
        $result = Gallery::search($category, $collection, $type, $page, $perPage, $section);
        Response::json([
            'data' => $result['items'],
            'meta' => [
                'page' => $page,
                'perPage' => $perPage,
                'total' => $result['total'],
                'totalPages' => (int) ceil($result['total'] / $perPage),
            ],
        ], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function createGalleryItem(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['title', 'type', 'category', 'collection', 'mediaId', 'tool', 'description', 'section']);
        $section = $body['section'] ?? 'gallery';
        if (!is_string($section) || !in_array($section, ['gallery', 'sanctuary'], true)) Response::error('validation_failed', 'The gallery section is invalid.', 422, [], $request->requestId);
        if ($section === 'sanctuary') {
            $context = Guard::requireRole($request, ['premium', 'admin', 'ellene']);
            Csrf::assertValid($request, $context['session']);
        }
        $type = $body['type'] ?? null;
        if (!is_string($type) || !in_array($type, ['image', 'video'], true)) {
            Response::error('validation_failed', 'The gallery type must be image or video.', 422, [], $request->requestId);
        }
        $category = $body['category'] ?? null;
        if (!is_string($category) || $category === '') {
            Response::error('validation_failed', 'The gallery category is invalid.', 422, [], $request->requestId);
        }
        $collection = self::optionalSlug($body['collection'] ?? null, $request);
        $data = [
            'title' => self::text($body['title'] ?? null, 'title', 1, 160, $request),
            'type' => $type,
            'section' => $section,
            'category' => $category,
            'collection' => $collection,
            'mediaId' => self::requiredPublicId($body['mediaId'] ?? null, 'mediaId', $request),
            'tool' => self::optionalText($body['tool'] ?? '', 'tool', 120, $request),
            'description' => self::text($body['description'] ?? null, 'description', 1, 5000, $request),
            'creatorPublicId' => (string) $context['member']['public_id'],
        ];
        try {
            $item = Gallery::create($data, (int) $context['member']['id']);
        } catch (InvalidArgumentException $exception) {
            Response::error('validation_failed', $exception->getMessage(), 422, [], $request->requestId);
        }
        Response::json(['data' => $item], 201, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function pendingGallery(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        $section = self::queryText($request->query['section'] ?? 'gallery', 'section', 20, $request) ?? 'gallery';
        if (!in_array($section, ['gallery', 'sanctuary'], true)) Response::error('validation_failed', 'The gallery section is invalid.', 422, [], $request->requestId);
        Response::json(['data' => Gallery::pending($section)], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function moderateGallery(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['action']);
        $action = $body['action'] ?? null;
        if (!is_string($action) || !in_array($action, ['approve', 'reject'], true)) Response::error('validation_failed', 'The moderation action is invalid.', 422, [], $request->requestId);
        $result = Gallery::moderate(self::pathId($parameters, $request), (int) $context['member']['id'], $action);
        if ($result === 'not_found') Response::error('not_found', 'The creation was not found.', 404, [], $request->requestId);
        if ($result === 'not_pending') Response::error('validation_failed', 'This creation is no longer pending review.', 409, [], $request->requestId);
        Response::json(['data' => ['status' => $result]], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function deleteGalleryItem(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $result = Gallery::remove(
            self::pathId($parameters, $request),
            (int) $context['member']['id'],
            (string) $context['member']['role'],
        );
        if ($result === 'not_found') {
            Response::error('gallery_item_not_found', 'The gallery item was not found.', 404, [], $request->requestId);
        }
        if ($result === 'forbidden') {
            Response::error('forbidden', 'You cannot remove this gallery item.', 403, [], $request->requestId);
        }
        Response::noContent($request->requestId);
    }

}
