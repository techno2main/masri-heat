<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Comments;
use App\Domain\InvalidPostMedia;
use App\Domain\Posts;
use App\Domain\RateLimitExceeded;
use App\Domain\Reactions;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;

trait PostControllerMutationActions
{
/** @param array<string, string> $parameters */
    public static function store(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::jsonBody($request);
        $unknown = array_values(array_diff(array_map('strval', array_keys($body)), ['text', 'category', 'mediaId']));
        if ($unknown !== []) {
            Response::error(
                'validation_failed',
                'The request contains fields that cannot be changed.',
                422,
                ['unknownFields' => $unknown],
                $request->requestId,
            );
        }

        $text = self::boundedText($body['text'] ?? null, 'text', 1, 2000, $request, true);
        $category = $body['category'] ?? null;
        if (!is_string($category) || preg_match('/\A[a-z0-9][a-z0-9-]{0,39}\z/D', $category) !== 1) {
            Response::error('validation_failed', 'A valid post category is required.', 422, [], $request->requestId);
        }
        $mediaPublicId = null;
        if (array_key_exists('mediaId', $body) && $body['mediaId'] !== null) {
            if (
                !is_string($body['mediaId'])
                || preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $body['mediaId']) !== 1
            ) {
                Response::error('validation_failed', 'A valid mediaId is required.', 422, [], $request->requestId);
            }
            $mediaPublicId = $body['mediaId'];
        }

        try {
            $post = Posts::create((int) $context['member']['id'], $text, $category, $mediaPublicId);
        } catch (InvalidPostMedia) {
            Response::error('validation_failed', 'The media must belong to the current member.', 422, [], $request->requestId);
        } catch (RateLimitExceeded $exception) {
            self::rateLimited($exception, $request);
        } catch (\InvalidArgumentException $exception) {
            Response::error('validation_failed', $exception->getMessage(), 422, [], $request->requestId);
        }
        Response::json(['data' => $post], 201, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function updateCategory(Request $request, array $parameters = []): never
    {
        $context = Guard::requireRole($request, ['admin', 'ellene']);
        Csrf::assertValid($request, $context['session']);
        $body = self::jsonBody($request);
        if (array_diff(array_map('strval', array_keys($body)), ['category']) !== []) Response::error('validation_failed', 'Only a category can be changed.', 422, [], $request->requestId);
        $category = $body['category'] ?? null;
        if (!is_string($category) || preg_match('/\A[a-z0-9][a-z0-9-]{0,39}\z/D', $category) !== 1) Response::error('validation_failed', 'A valid category is required.', 422, [], $request->requestId);
        $id = $parameters['id'] ?? '';
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $id) !== 1) Response::error('not_found', 'The post was not found.', 404, [], $request->requestId);
        if (!Posts::updateCategory($id, $category)) Response::error('not_found', 'The post or category was not found.', 404, [], $request->requestId);
        Response::json(['data' => ['category' => $category]], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function updateFraming(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::jsonBody($request);
        if (array_diff(array_map('strval', array_keys($body)), ['x', 'y', 'zoom']) !== []) {
            Response::error('validation_failed', 'Only image framing can be changed.', 422, [], $request->requestId);
        }
        $x = $body['x'] ?? null;
        $y = $body['y'] ?? null;
        $zoom = $body['zoom'] ?? null;
        if (!is_int($x) || $x < 0 || $x > 100 || !is_int($y) || $y < 0 || $y > 100 || !is_int($zoom) || $zoom < 50 || $zoom > 200) {
            Response::error('validation_failed', 'Image framing must use percentages from 0 to 100.', 422, [], $request->requestId);
        }
        $id = self::pathId($parameters, $request);
        $result = Posts::updateMediaFraming($id, (int) $context['member']['id'], $x, $y, $zoom);
        if ($result === 'forbidden') {
            Response::error('forbidden', 'Only the author can change this image framing.', 403, [], $request->requestId);
        }
        if ($result === 'not_found') {
            Response::error('post_not_found', 'The image post was not found.', 404, [], $request->requestId);
        }
        if ($result === 'unavailable') {
            Response::error('migration_required', 'Image framing is not available until the database migrations are applied.', 503, [], $request->requestId);
        }
        Response::json(['data' => ['x' => $x, 'y' => $y, 'zoom' => $zoom]], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function react(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $reacted = $request->method === 'POST';
        $result = Reactions::set(
            self::pathId($parameters, $request),
            (int) $context['member']['id'],
            $reacted,
        );
        if ($result === null) {
            Response::error('post_not_found', 'The requested post was not found.', 404, [], $request->requestId);
        }
        Response::json(['data' => $result], 200, $request->requestId);
    }

/** @param array<string, string> $parameters */
    public static function destroy(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $result = Posts::softDelete(
            self::pathId($parameters, $request),
            (int) $context['member']['id'],
            (string) $context['member']['role'],
        );
        if ($result === 'not_found') {
            Response::error('post_not_found', 'The requested post was not found.', 404, [], $request->requestId);
        }
        if ($result === 'forbidden') {
            Response::error('forbidden', 'You cannot remove this post.', 403, [], $request->requestId);
        }
        Response::noContent($request->requestId);
    }

}
