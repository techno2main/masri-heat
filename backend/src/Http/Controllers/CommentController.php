<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Comments;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;

final class CommentController
{
    /** @param array<string, string> $parameters */
    public static function destroy(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $id = $parameters['id'] ?? '';
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $id) !== 1) {
            Response::error('not_found', 'The requested comment was not found.', 404, [], $request->requestId);
        }

        $result = Comments::softDelete(
            $id,
            (int) $context['member']['id'],
            (string) $context['member']['role'],
        );
        if ($result === 'not_found') {
            Response::error('comment_not_found', 'The requested comment was not found.', 404, [], $request->requestId);
        }
        if ($result === 'forbidden') {
            Response::error('forbidden', 'You cannot remove this comment.', 403, [], $request->requestId);
        }
        Response::noContent($request->requestId);
    }
}
