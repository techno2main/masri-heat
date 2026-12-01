<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Members;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use PDOException;

final class MemberController
{
    /** @param array<string, string> $parameters */
    public static function index(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $query = self::queryText($request->query['q'] ?? '', 'q', 100, $request);
        $perPage = self::queryInteger($request->query['per_page'] ?? null, 'per_page', 20, 1, 50, $request);
        $maxPage = intdiv(PHP_INT_MAX - 1, $perPage) + 1;
        $page = self::queryInteger($request->query['page'] ?? null, 'page', 1, 1, $maxPage, $request);
        $result = Members::search($query, $page, $perPage, (int) $context['member']['id']);

        Response::json([
            'data' => $result['members'],
            'meta' => [
                'page' => $page,
                'perPage' => $perPage,
                'total' => $result['total'],
                'totalPages' => (int) ceil($result['total'] / $perPage),
            ],
        ], 200, $request->requestId);
    }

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

    /** @param array<string, string> $parameters */
    public static function show(Request $request, array $parameters = []): never
    {
        Guard::requireActiveMember($request);
        $identifier = trim($parameters['id'] ?? '');
        $member = $identifier === '' ? null : Members::find($identifier);
        if ($member === null) {
            Response::error('member_not_found', 'The requested member was not found.', 404, [], $request->requestId);
        }

        Response::json(['data' => $member], 200, $request->requestId);
    }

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

    private static function queryText(mixed $value, string $field, int $maxLength, Request $request): string
    {
        if (!is_string($value)) {
            Response::error('validation_failed', 'The ' . $field . ' parameter must be text.', 422, [], $request->requestId);
        }
        $value = trim($value);
        if (self::textLength($value) > $maxLength || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            Response::error('validation_failed', 'The ' . $field . ' parameter is too long or contains control characters.', 422, [], $request->requestId);
        }
        return $value;
    }

    private static function queryInteger(
        mixed $value,
        string $field,
        int $default,
        int $min,
        int $max,
        Request $request,
    ): int
    {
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
        if (!is_array($request->json)) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }
        return $request->json;
    }

    private static function boundedText(
        mixed $value,
        string $field,
        int $minLength,
        int $maxLength,
        bool $allowEmpty,
        Request $request,
    ): string {
        if (!is_string($value)) {
            Response::error('validation_failed', 'A valid ' . $field . ' is required.', 422, [], $request->requestId);
        }
        if (function_exists('mb_check_encoding') && !mb_check_encoding($value, 'UTF-8')) {
            Response::error('validation_failed', 'The ' . $field . ' must use valid UTF-8.', 422, [], $request->requestId);
        }

        $value = trim($value);
        $length = self::textLength($value);
        if (
            (!$allowEmpty && $length === 0)
            || $length < $minLength
            || $length > $maxLength
            || preg_match('/[\x00-\x1F\x7F]/', $value) === 1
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
}
