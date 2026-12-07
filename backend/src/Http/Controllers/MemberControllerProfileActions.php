<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Members;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use PDOException;

trait MemberControllerProfileActions
{
/** @param array<string, string> $parameters */
    public static function updateMe(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::jsonBody($request);
        $allowedFields = ['displayName', 'username', 'bio', 'coverMediaId', 'avatarMediaId', 'country', 'locale'];
        $unknownFields = array_values(array_diff(array_map('strval', array_keys($body)), $allowedFields));
        if ($unknownFields !== []) {
            Response::error(
                'validation_failed',
                'The request contains fields that cannot be changed.',
                422,
                ['unknownFields' => $unknownFields],
                $request->requestId,
            );
        }

        $memberId = (int) $context['member']['id'];
        $changes = [];
        if (array_key_exists('displayName', $body)) {
            $changes['display_name'] = self::boundedText($body['displayName'], 'displayName', 1, 50, false, $request);
        }
        if (array_key_exists('username', $body)) {
            $username = $body['username'];
            if (!is_string($username)) {
                Response::error('validation_failed', 'A valid username is required.', 422, [], $request->requestId);
            }
            $username = strtolower(trim($username));
            if (preg_match('/\A[a-z0-9._-]{3,30}\z/D', $username) !== 1) {
                Response::error('validation_failed', 'The username format is invalid.', 422, [], $request->requestId);
            }
            if (Members::usernameTaken($username, $memberId)) {
                Response::error('username_taken', 'This username is already in use.', 409, [], $request->requestId);
            }
            $changes['username'] = $username;
        }
        if (array_key_exists('bio', $body)) {
            $changes['bio'] = self::boundedText($body['bio'], 'bio', 0, 280, true, $request);
        }
        if (array_key_exists('country', $body)) {
            $changes['country'] = self::boundedText($body['country'], 'country', 1, 60, false, $request);
        }
        foreach (['coverMediaId' => 'cover_url', 'avatarMediaId' => 'avatar_url'] as $field => $column) {
            if (!array_key_exists($field, $body)) continue;
            $value = $body[$field];
            if ($value === null) {
                $changes[$column] = $column === 'cover_url' ? '' : null;
                continue;
            }
            if (!is_string($value) || strlen($value) > 32 || Members::mediaPublicId($value, $memberId) === null) {
                Response::error('validation_failed', 'Invalid profile image.', 422, [], $request->requestId);
            }
            $changes[$column] = '/api/v1/media/' . $value;
        }
        if (array_key_exists('locale', $body)) {
            if (!is_string($body['locale']) || !in_array($body['locale'], ['en', 'fr'], true)) {
                Response::error('validation_failed', 'The locale must be en or fr.', 422, [], $request->requestId);
            }
            $changes['locale'] = $body['locale'];
        }

        try {
            Members::update($memberId, $changes);
        } catch (PDOException $exception) {
            if (isset($changes['username']) && $exception->getCode() === '23000') {
                Response::error('username_taken', 'This username is already in use.', 409, [], $request->requestId);
            }
            throw $exception;
        }

        $member = Members::find((string) $context['member']['public_id']);
        if ($member === null) {
            Response::error('member_not_found', 'The requested member was not found.', 404, [], $request->requestId);
        }
        Response::json(['data' => $member], 200, $request->requestId);
    }

}
