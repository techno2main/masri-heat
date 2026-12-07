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

trait ContentControllerGalleryTaxonomy
{
/** @param array<string, string> $parameters */
    public static function collections(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        Response::json(['data' => Gallery::collections()], 200, $request->requestId);
    }

public static function galleryTaxonomy(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        $section = self::queryText($request->query['section'] ?? 'gallery', 'section', 20, $request) ?? 'gallery';
        if (!in_array($section, ['agora', 'gallery', 'sanctuary'], true)) Response::error('validation_failed', 'The gallery section is invalid.', 422, [], $request->requestId);
        if ($section === 'sanctuary') Guard::requireRole($request, ['premium', 'admin', 'ellene']);
        Response::json(['data' => Gallery::taxonomy($section)], 200, $request->requestId);
    }

public static function saveGalleryCategory(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['section', 'slug', 'previousSlug', 'title', 'titleFr']);
        $section = $body['section'] ?? null;
        if (!is_string($section) || !in_array($section, ['agora', 'gallery', 'sanctuary'], true)) Response::error('validation_failed', 'The gallery section is invalid.', 422, [], $request->requestId);
        $slug = self::optionalSlug($body['slug'] ?? null, $request);
        if ($slug === null) Response::error('validation_failed', 'A category slug is required.', 422, [], $request->requestId);
        $previousSlug = self::optionalSlug($body['previousSlug'] ?? null, $request);
        $result = Gallery::saveCategory(
            $section,
            $slug,
            self::text($body['title'] ?? null, 'English category title', 1, 120, $request),
            self::text($body['titleFr'] ?? null, 'French category title', 1, 120, $request),
            $previousSlug,
        );
        if ($result === 'not_found') Response::error('not_found', 'The category no longer exists.', 404, [], $request->requestId);
        if ($result === 'taken') Response::error('category_slug_taken', 'This category ID is already in use.', 409, [], $request->requestId);
        Response::json(['data' => ['slug' => $slug]], 200, $request->requestId);
    }

public static function deleteGalleryCategory(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $section = self::queryText($request->query['section'] ?? null, 'section', 20, $request);
        $slug = self::optionalSlug($parameters['slug'] ?? null, $request);
        if (!in_array($section, ['agora', 'gallery', 'sanctuary'], true) || $slug === null) Response::error('validation_failed', 'The taxonomy target is invalid.', 422, [], $request->requestId);
        if (!Gallery::deleteCategory($section, $slug)) Response::error('category_in_use', 'The category is still used by a creation.', 409, [], $request->requestId);
        Response::json(['data' => ['deleted' => true]], 200, $request->requestId);
    }

public static function saveGalleryCollection(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['section', 'slug', 'title', 'titleFr', 'description', 'descriptionFr']);
        $section = $body['section'] ?? null;
        if (!is_string($section) || !in_array($section, ['gallery', 'sanctuary'], true)) Response::error('validation_failed', 'The gallery section is invalid.', 422, [], $request->requestId);
        $slug = self::optionalSlug($body['slug'] ?? null, $request);
        if ($slug === null) Response::error('validation_failed', 'A collection slug is required.', 422, [], $request->requestId);
        Gallery::saveCollection($section, $slug, self::text($body['title'] ?? null, 'English collection title', 1, 120, $request), self::text($body['titleFr'] ?? null, 'French collection title', 1, 120, $request), self::optionalText($body['description'] ?? '', 'collection description', 280, $request), self::optionalText($body['descriptionFr'] ?? '', 'French collection description', 280, $request));
        Response::json(['data' => ['slug' => $slug]], 200, $request->requestId);
    }

public static function deleteGalleryCollection(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $section = self::queryText($request->query['section'] ?? null, 'section', 20, $request);
        $slug = self::optionalSlug($parameters['slug'] ?? null, $request);
        if (!in_array($section, ['gallery', 'sanctuary'], true) || $slug === null) Response::error('validation_failed', 'The taxonomy target is invalid.', 422, [], $request->requestId);
        if (!Gallery::deleteCollection($section, $slug)) Response::error('not_found', 'The collection was not found.', 404, [], $request->requestId);
        Response::json(['data' => ['deleted' => true]], 200, $request->requestId);
    }

public static function updateGalleryCategory(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request, ['category']);
        $category = self::optionalSlug($body['category'] ?? null, $request);
        if ($category === null) Response::error('validation_failed', 'A category slug is required.', 422, [], $request->requestId);
        if (!Gallery::updateCategory(self::pathId($parameters, $request), $category)) Response::error('not_found', 'The creation or category was not found.', 404, [], $request->requestId);
        Response::json(['data' => ['category' => $category]], 200, $request->requestId);
    }

}
