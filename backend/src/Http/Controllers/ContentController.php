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

final class ContentController
{
    private const LINK_PATHS = [
        '/wall', '/members', '/events', '/ellene', '/sanctuary',
        '/gallery', '/oracle', '/shop', '/membership',
    ];

    /** @param array<string, string> $parameters */
    public static function newsletters(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $result = Newsletters::published();
        Response::json([
            'data' => $result['editions'],
            'meta' => [
                'subscribers' => $result['subscribers'],
                'subscribed' => Newsletters::isSubscribed((int) $context['member']['id']),
            ],
        ], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function newsletter(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        $editionId = self::pathId($parameters, $request);
        $edition = Newsletters::find($editionId);
        if ($edition === null) {
            Response::error('newsletter_not_found', 'The requested newsletter was not found.', 404, [], $request->requestId);
        }
        Response::json(['data' => $edition], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function saveNewsletter(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['ellene']);
        Csrf::assertValid($request, $context['session']);
        $pathId = $parameters['id'] ?? null;
        $allowed = ['slug', 'issue', 'title', 'subtitle', 'publishedOn', 'coverMediaId', 'readingMinutes', 'status', 'blocks'];
        if ($pathId === null) {
            $allowed[] = 'id';
        }
        $body = self::body($request, $allowed);
        if (is_string($pathId)) {
            $existing = Newsletters::editable($pathId);
            if ($existing === null) {
                Response::error('newsletter_not_found', 'The requested newsletter was not found.', 404, [], $request->requestId);
            }
            if (!array_key_exists('blocks', $body)) {
                unset($existing['blocks']);
            }
            $body = array_replace($existing, $body);
        }

        $id = $pathId === null
            ? self::optionalPublicId($body['id'] ?? null, 'id', $request)
            : self::pathId($parameters, $request);
        $slug = $body['slug'] ?? ($id ?? ('papyrus-' . (string) ($body['issue'] ?? '')));
        if (!is_string($slug) || preg_match('/\A[a-z0-9][a-z0-9-]{0,31}\z/D', $slug) !== 1) {
            Response::error('validation_failed', 'The newsletter slug is invalid.', 422, [], $request->requestId);
        }
        $issue = self::integer($body['issue'] ?? null, 'issue', 1, 65535, $request);
        $title = self::text($body['title'] ?? null, 'title', 1, 160, $request);
        $subtitle = self::text($body['subtitle'] ?? null, 'subtitle', 1, 280, $request);
        $publishedOn = self::date($body['publishedOn'] ?? null, 'publishedOn', $request);
        $readingMinutes = self::integer($body['readingMinutes'] ?? 1, 'readingMinutes', 1, 255, $request);
        $status = $body['status'] ?? 'published';
        if (!is_string($status) || !in_array($status, ['draft', 'published', 'archived'], true)) {
            Response::error('validation_failed', 'The newsletter status is invalid.', 422, [], $request->requestId);
        }
        $coverMediaId = self::optionalPublicId($body['coverMediaId'] ?? null, 'coverMediaId', $request);
        $blocks = null;
        if (array_key_exists('blocks', $body)) {
            $blocks = self::blocks($body['blocks'], $request);
        } elseif ($pathId === null) {
            Response::error('validation_failed', 'At least one content block is required.', 422, [], $request->requestId);
        }

        try {
            $edition = Newsletters::save($pathId === null ? null : $id, [
                'id' => $id,
                'slug' => $slug,
                'issue' => $issue,
                'title' => $title,
                'subtitle' => $subtitle,
                'publishedOn' => $publishedOn,
                'readingMinutes' => $readingMinutes,
                'status' => $status,
                'coverMediaId' => $coverMediaId,
            ], $blocks, (int) $context['member']['id']);
        } catch (InvalidArgumentException $exception) {
            Response::error('validation_failed', $exception->getMessage(), 422, [], $request->requestId);
        } catch (PDOException $exception) {
            if ($exception->getCode() === '23000') {
                Response::error('newsletter_conflict', 'The newsletter ID, slug or issue is already in use.', 409, [], $request->requestId);
            }
            throw $exception;
        }
        if ($edition === []) {
            Response::error('newsletter_not_found', 'The requested newsletter was not found.', 404, [], $request->requestId);
        }
        Response::json(['data' => $edition], $pathId === null ? 201 : 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function subscribe(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $memberId = (int) $context['member']['id'];
        Newsletters::subscribe($memberId);
        Response::json(['data' => ['subscribed' => true]], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function unsubscribe(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        Newsletters::unsubscribe((int) $context['member']['id']);
        Response::json(['data' => ['subscribed' => false]], 200, $request->requestId);
    }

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
        if (!is_string($category) || !in_array($category, self::GALLERY_CATEGORIES, true)) {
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

    /** @param array<string, string> $parameters */
    public static function premiumItems(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['premium', 'admin', 'ellene']);
        Response::json(['data' => Premium::published()], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function manageablePremiumItems(Request $request, array $parameters = []): never
    {
        Guard::requireRole($request, ['admin', 'ellene']);
        Response::json(['data' => Premium::manageable()], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function savePremiumItem(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $pathId = $parameters['id'] ?? null;
        $body = self::body($request, [
            'title', 'description', 'rubric', 'mediaId', 'assetId', 'duration', 'status',
        ]);
        $title = self::text($body['title'] ?? null, 'title', 1, 160, $request);
        $description = self::text($body['description'] ?? null, 'description', 1, 10000, $request);
        $rubric = $body['rubric'] ?? null;
        if (!is_string($rubric) || !in_array($rubric, ['announcements', 'behind_the_scenes', 'creations'], true)) {
            Response::error('validation_failed', 'The content rubric is invalid.', 422, [], $request->requestId);
        }
        $status = $body['status'] ?? 'published';
        if (!is_string($status) || !in_array($status, ['draft', 'published', 'archived'], true)) {
            Response::error('validation_failed', 'The content status is invalid.', 422, [], $request->requestId);
        }
        $duration = null;
        if (isset($body['duration']) && $body['duration'] !== '') {
            if (!is_string($body['duration']) || preg_match('/\A([0-9]{1,4}):([0-5][0-9])\z/D', $body['duration'], $parts) !== 1) {
                Response::error('validation_failed', 'The duration must use minutes:seconds.', 422, [], $request->requestId);
            }
            $duration = (int) $parts[1] * 60 + (int) $parts[2];
        }
        try {
            $item = Premium::save(
                is_string($pathId) ? self::pathId($parameters, $request) : null,
                [
                    'title' => $title,
                    'description' => $description,
                    'rubric' => $rubric,
                    'mediaId' => self::optionalPublicId($body['mediaId'] ?? null, 'mediaId', $request),
                    'assetId' => self::optionalPublicId($body['assetId'] ?? null, 'assetId', $request),
                    'durationSeconds' => $duration,
                    'status' => $status,
                ],
                (int) $context['member']['id'],
            );
        } catch (\InvalidArgumentException $error) {
            Response::error('validation_failed', $error->getMessage(), 422, [], $request->requestId);
        }
        if ($item === []) {
            Response::error('premium_item_not_found', 'The premium item was not found.', 404, [], $request->requestId);
        }
        Response::json(['data' => $item], $pathId === null ? 201 : 200, $request->requestId);
    }

    /** @param array<string, mixed> $body
     *  @param list<string> $allowed
     *  @return array<string, mixed>
     */
    private static function body(Request $request, array $allowed): array
    {
        if ($request->jsonError !== null) {
            Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        }
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }
        $unknown = array_values(array_diff(array_map('strval', array_keys($request->json)), $allowed));
        if ($unknown !== []) {
            Response::error('validation_failed', 'The request contains unsupported fields.', 422, ['unknownFields' => $unknown], $request->requestId);
        }
        return $request->json;
    }

    /** @return list<array<string, mixed>> */
    private static function blocks(mixed $value, Request $request): array
    {
        if (!is_array($value) || !array_is_list($value) || count($value) < 1 || count($value) > 100) {
            Response::error('validation_failed', 'blocks must contain between 1 and 100 items.', 422, [], $request->requestId);
        }
        $result = [];
        foreach ($value as $block) {
            if (!is_array($block) || !is_string($block['kind'] ?? null)) {
                Response::error('validation_failed', 'Each content block must declare a valid kind.', 422, [], $request->requestId);
            }
            $kind = $block['kind'];
            $schemas = [
                'intro' => ['kind', 'text'],
                'heading' => ['kind', 'text'],
                'paragraph' => ['kind', 'text'],
                'quote' => ['kind', 'text', 'author'],
                'image' => ['kind', 'mediaId', 'caption'],
                'list' => ['kind', 'title', 'items'],
                'link' => ['kind', 'label', 'to'],
            ];
            if (!isset($schemas[$kind])) {
                Response::error('validation_failed', 'The content block kind is invalid.', 422, [], $request->requestId);
            }
            $unknown = array_diff(array_map('strval', array_keys($block)), $schemas[$kind]);
            if ($unknown !== []) {
                Response::error('validation_failed', 'A content block contains unsupported fields.', 422, ['unknownFields' => array_values($unknown)], $request->requestId);
            }
            if (in_array($kind, ['intro', 'heading', 'paragraph', 'quote'], true)) {
                $item = ['kind' => $kind, 'text' => self::text($block['text'] ?? null, 'block text', 1, 10000, $request)];
                if ($kind === 'quote' && array_key_exists('author', $block)) {
                    $item['author'] = self::optionalText($block['author'], 'quote author', 80, $request);
                }
            } elseif ($kind === 'image') {
                $item = ['kind' => 'image', 'mediaId' => self::requiredPublicId($block['mediaId'] ?? null, 'mediaId', $request)];
                if (array_key_exists('caption', $block)) {
                    $item['caption'] = self::optionalText($block['caption'], 'caption', 200, $request);
                }
            } elseif ($kind === 'list') {
                $items = $block['items'] ?? null;
                if (!is_array($items) || !array_is_list($items) || count($items) < 1 || count($items) > 50) {
                    Response::error('validation_failed', 'A list block requires between 1 and 50 text items.', 422, [], $request->requestId);
                }
                $cleanItems = array_map(fn (mixed $line): string => self::text($line, 'list item', 1, 400, $request), $items);
                $item = ['kind' => 'list', 'items' => $cleanItems];
                if (array_key_exists('title', $block)) {
                    $item['title'] = self::optionalText($block['title'], 'list title', 160, $request);
                }
            } else {
                $to = $block['to'] ?? null;
                if (!is_string($to) || !in_array($to, self::LINK_PATHS, true)) {
                    Response::error('validation_failed', 'The link destination is not allowed.', 422, [], $request->requestId);
                }
                $item = [
                    'kind' => 'link',
                    'label' => self::text($block['label'] ?? null, 'link label', 1, 80, $request),
                    'to' => $to,
                ];
            }
            $result[] = $item;
        }
        return $result;
    }

    private static function text(mixed $value, string $field, int $min, int $max, Request $request): string
    {
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }
        $value = trim($value);
        if (mb_strlen($value, 'UTF-8') < $min || mb_strlen($value, 'UTF-8') > $max
            || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' length is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

    private static function optionalText(mixed $value, string $field, int $max, Request $request): string
    {
        if ($value === null) {
            return '';
        }
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8') || mb_strlen(trim($value), 'UTF-8') > $max
            || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' is invalid.', 422, [], $request->requestId);
        }
        return trim($value);
    }

    private static function date(mixed $value, string $field, Request $request): string
    {
        if (!is_string($value) || preg_match('/\A\d{4}-\d{2}-\d{2}\z/D', $value) !== 1
            || !checkdate((int) substr($value, 5, 2), (int) substr($value, 8, 2), (int) substr($value, 0, 4))) {
            Response::error('validation_failed', 'The ' . $field . ' date must use YYYY-MM-DD.', 422, [], $request->requestId);
        }
        return $value;
    }

    private static function integer(mixed $value, string $field, int $min, int $max, Request $request): int
    {
        if ((!is_string($value) && !is_int($value)) || preg_match('/\A[0-9]+\z/D', (string) $value) !== 1) {
            Response::error('validation_failed', 'The ' . $field . ' must be an integer.', 422, [], $request->requestId);
        }
        $parsed = filter_var($value, FILTER_VALIDATE_INT);
        if ($parsed === false || $parsed < $min || $parsed > $max) {
            Response::error('validation_failed', 'The ' . $field . ' is out of range.', 422, [], $request->requestId);
        }
        return $parsed;
    }

    private static function optionalPublicId(mixed $value, string $field, Request $request): ?string
    {
        if ($value === null) {
            return null;
        }
        if (!is_string($value) || preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}\z/D', $value) !== 1) {
            Response::error('validation_failed', 'The ' . $field . ' is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

    private static function requiredPublicId(mixed $value, string $field, Request $request): string
    {
        $id = self::optionalPublicId($value, $field, $request);
        if ($id === null) {
            Response::error('validation_failed', 'The ' . $field . ' is required.', 422, [], $request->requestId);
        }
        return $id;
    }

    private static function optionalSlug(mixed $value, Request $request): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value) || preg_match('/\A[a-z0-9][a-z0-9-]{0,39}\z/D', $value) !== 1) {
            Response::error('validation_failed', 'The collection slug is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

    private static function queryText(mixed $value, string $field, int $max, Request $request): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value) || mb_strlen($value, 'UTF-8') > $max
            || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' filter is invalid.', 422, [], $request->requestId);
        }
        return trim($value);
    }

    /** @return array{int, int} */
    private static function pagination(Request $request): array
    {
        $page = self::integer($request->query['page'] ?? 1, 'page', 1, 1000000, $request);
        $perPage = self::integer($request->query['per_page'] ?? 20, 'per_page', 1, 50, $request);
        return [$page, $perPage];
    }

    private static function pathId(array $parameters, Request $request): string
    {
        $id = $parameters['id'] ?? '';
        if (preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}\z/D', $id) !== 1) {
            Response::error('not_found', 'The requested resource was not found.', 404, [], $request->requestId);
        }
        return $id;
    }
}
