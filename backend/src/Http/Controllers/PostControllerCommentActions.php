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

trait PostControllerCommentActions
{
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

}
