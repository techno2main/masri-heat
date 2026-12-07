<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Members;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use PDOException;

trait MemberControllerFavoriteActions
{
/** @param array<string, string> $parameters */
    public static function favorite(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $publicId = trim($parameters['id'] ?? '');
        if ($publicId === '' || preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $publicId) !== 1) {
            Response::error('validation_failed', 'A valid member id is required.', 422, [], $request->requestId);
        }

        $favorite = $request->method === 'PUT';
        $result = Members::setFavorite((int) $context['member']['id'], $publicId, $favorite);
        if ($result === null) {
            Response::error('member_not_found', 'The requested member was not found.', 404, [], $request->requestId);
        }
        if ($result === -1) {
            Response::error('validation_failed', 'A member cannot favorite their own profile.', 422, [], $request->requestId);
        }

        if (!$favorite) {
            Response::noContent($request->requestId);
        }
        Response::json(['data' => ['id' => $publicId, 'isFavorite' => true]], 200, $request->requestId);
    }

}
