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

trait ContentControllerPremiumContent
{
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

}
