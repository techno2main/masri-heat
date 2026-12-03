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

final class PostController
{
    /** @param array<string, string> $parameters */
    public static function index(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $category = self::optionalQueryText($request->query['category'] ?? null, 'category', 40, $request);
        $author = self::optionalQueryText($request->query['author'] ?? null, 'author', 64, $request);
        $perPage = self::queryInteger($request->query['per_page'] ?? null, 'per_page', 20, 1, 50, $request);
        $maxPage = intdiv(PHP_INT_MAX - 1, $perPage) + 1;
        $page = self::queryInteger($request->query['page'] ?? null, 'page', 1, 1, $maxPage, $request);

        $result = Posts::search(
            $category,
            $author,
            $page,
            $perPage,
            (int) $context['member']['id'],
        );
        Response::json([
            'data' => $result['posts'],
            'meta' => [
                'page' => $page,
                'perPage' => $perPage,
                'total' => $result['total'],
                'totalPages' => (int) ceil($result['total'] / $perPage),
            ],
        ], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function show(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $post = Posts::find(self::pathId($parameters, $request), (int) $context['member']['id']);
        if ($post === null) {
            Response::error('post_not_found', 'The requested post was not found.', 404, [], $request->requestId);
        }
        Response::json(['data' => $post], 200, $request->requestId);
    }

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
    public static function comments(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        $perPage = self::queryInteger($request->query['per_page'] ?? null, 'per_page', 50, 1, 100, $request);
        $maxPage = intdiv(PHP_INT_MAX - 1, $perPage) + 1;
        $page = self::queryInteger($request->query['page'] ?? null, 'page', 1, 1, $maxPage, $request);
        $result = Comments::forPost(self::pathId($parameters, $request), $page, $perPage);
        if ($result === null) {
            Response::error('post_not_found', 'The requested post was not found.', 404, [], $request->requestId);
        }
        Response::json([
            'data' => $result['comments'],
            'meta' => [
                'page' => $page,
                'perPage' => $perPage,
                'total' => $result['total'],
                'totalPages' => (int) ceil($result['total'] / $perPage),
            ],
        ], 200, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function storeComment(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::jsonBody($request);
        $unknown = array_values(array_diff(array_map('strval', array_keys($body)), ['text']));
        if ($unknown !== []) {
            Response::error(
                'validation_failed',
                'The request contains fields that cannot be changed.',
                422,
                ['unknownFields' => $unknown],
                $request->requestId,
            );
        }
        $text = self::boundedText($body['text'] ?? null, 'text', 1, 1000, $request, true);

        try {
            $comment = Comments::create(
                (int) $context['member']['id'],
                self::pathId($parameters, $request),
                $text,
            );
        } catch (RateLimitExceeded $exception) {
            self::rateLimited($exception, $request);
        }
        if ($comment === null) {
            Response::error('post_not_found', 'The requested post was not found.', 404, [], $request->requestId);
        }
        Response::json(['data' => $comment], 201, $request->requestId);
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

    private static function pathId(array $parameters, Request $request): string
    {
        $id = $parameters['id'] ?? '';
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $id) !== 1) {
            Response::error('not_found', 'The requested resource was not found.', 404, [], $request->requestId);
        }
        return $id;
    }

    private static function optionalQueryText(mixed $value, string $field, int $maxLength, Request $request): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value)) {
            Response::error('validation_failed', 'The ' . $field . ' parameter must be text.', 422, [], $request->requestId);
        }
        $value = trim($value);
        if (self::textLength($value) > $maxLength || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' parameter is invalid.', 422, [], $request->requestId);
        }
        return $value === '' ? null : $value;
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

    /** @return array<string, mixed> */
    private static function jsonBody(Request $request): array
    {
        if ($request->jsonError !== null) {
            Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        }
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }
        return $request->json;
    }

    private static function boundedText(
        mixed $value,
        string $field,
        int $minLength,
        int $maxLength,
        Request $request,
        bool $allowNewlines = false,
    ): string {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }
        if (function_exists('mb_check_encoding') && !mb_check_encoding($value, 'UTF-8')) {
            Response::error('validation_failed', 'The ' . $field . ' must use valid UTF-8.', 422, [], $request->requestId);
        }
        $value = trim($value);
        $controlPattern = $allowNewlines ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/';
        $length = self::textLength($value);
        if (
            $length < $minLength
            || $length > $maxLength
            || preg_match($controlPattern, $value) === 1
        ) {
            Response::error('validation_failed', 'The ' . $field . ' length is invalid.', 422, [], $request->requestId);
        }
        return $value;
    }

    private static function textLength(string $value): int
    {
        if (function_exists('mb_strlen')) {
            return mb_strlen($value, 'UTF-8');
        }
        $length = preg_match_all('/./us', $value);
        return $length === false ? strlen($value) : $length;
    }

    private static function rateLimited(RateLimitExceeded $exception, Request $request): never
    {
        header('Retry-After: ' . $exception->retryAfter);
        Response::error(
            'too_many_attempts',
            'You have reached the allowed publishing rate.',
            429,
            ['retryAfter' => $exception->retryAfter],
            $request->requestId,
        );
    }
}
