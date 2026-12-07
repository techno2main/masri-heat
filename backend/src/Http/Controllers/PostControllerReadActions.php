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

trait PostControllerReadActions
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

}
