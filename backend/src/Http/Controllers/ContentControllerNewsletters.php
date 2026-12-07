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

trait ContentControllerNewsletters
{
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

}
