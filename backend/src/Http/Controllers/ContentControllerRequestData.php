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

trait ContentControllerRequestData
{
/** @param array<string, mixed> $body
     *  @param list<string> $allowed
     *  @return array<string, mixed>
     */
    private static function body(Request $request, array $allowed): array
    {
        if ($request->jsonError !== null) {
            Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        }
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) {
            Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        }
        $unknown = array_values(array_diff(array_map('strval', array_keys($request->json)), $allowed));
        if ($unknown !== []) {
            Response::error('validation_failed', 'The request contains unsupported fields.', 422, ['unknownFields' => $unknown], $request->requestId);
        }
        return $request->json;
    }

/** @return list<array<string, mixed>> */
    private static function blocks(mixed $value, Request $request): array
    {
        if (!is_array($value) || !array_is_list($value) || count($value) < 1 || count($value) > 100) {
            Response::error('validation_failed', 'blocks must contain between 1 and 100 items.', 422, [], $request->requestId);
        }
        $result = [];
        foreach ($value as $block) {
            if (!is_array($block) || !is_string($block['kind'] ?? null)) {
                Response::error('validation_failed', 'Each content block must declare a valid kind.', 422, [], $request->requestId);
            }
            $kind = $block['kind'];
            $schemas = [
                'intro' => ['kind', 'text'],
                'heading' => ['kind', 'text'],
                'paragraph' => ['kind', 'text'],
                'quote' => ['kind', 'text', 'author'],
                'image' => ['kind', 'mediaId', 'caption'],
                'list' => ['kind', 'title', 'items'],
                'link' => ['kind', 'label', 'to'],
            ];
            if (!isset($schemas[$kind])) {
                Response::error('validation_failed', 'The content block kind is invalid.', 422, [], $request->requestId);
            }
            $unknown = array_diff(array_map('strval', array_keys($block)), $schemas[$kind]);
            if ($unknown !== []) {
                Response::error('validation_failed', 'A content block contains unsupported fields.', 422, ['unknownFields' => array_values($unknown)], $request->requestId);
            }
            if (in_array($kind, ['intro', 'heading', 'paragraph', 'quote'], true)) {
                $item = ['kind' => $kind, 'text' => self::text($block['text'] ?? null, 'block text', 1, 10000, $request)];
                if ($kind === 'quote' && array_key_exists('author', $block)) {
                    $item['author'] = self::optionalText($block['author'], 'quote author', 80, $request);
                }
            } elseif ($kind === 'image') {
                $item = ['kind' => 'image', 'mediaId' => self::requiredPublicId($block['mediaId'] ?? null, 'mediaId', $request)];
                if (array_key_exists('caption', $block)) {
                    $item['caption'] = self::optionalText($block['caption'], 'caption', 200, $request);
                }
            } elseif ($kind === 'list') {
                $items = $block['items'] ?? null;
                if (!is_array($items) || !array_is_list($items) || count($items) < 1 || count($items) > 50) {
                    Response::error('validation_failed', 'A list block requires between 1 and 50 text items.', 422, [], $request->requestId);
                }
                $cleanItems = array_map(fn (mixed $line): string => self::text($line, 'list item', 1, 400, $request), $items);
                $item = ['kind' => 'list', 'items' => $cleanItems];
                if (array_key_exists('title', $block)) {
                    $item['title'] = self::optionalText($block['title'], 'list title', 160, $request);
                }
            } else {
                $to = $block['to'] ?? null;
                if (!is_string($to) || !in_array($to, self::LINK_PATHS, true)) {
                    Response::error('validation_failed', 'The link destination is not allowed.', 422, [], $request->requestId);
                }
                $item = [
                    'kind' => 'link',
                    'label' => self::text($block['label'] ?? null, 'link label', 1, 80, $request),
                    'to' => $to,
                ];
            }
            $result[] = $item;
        }
        return $result;
    }

}
