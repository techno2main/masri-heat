<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Db\Connection;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use App\Media\Storage;
use InvalidArgumentException;
use Throwable;

final class MediaController
{
    /** @param array<string, string> $parameters */
    public static function store(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $upload = $request->files['file'] ?? null;
        if (!is_array($upload)) {
            Response::error('validation_failed', 'A file field is required.', 422, [], $request->requestId);
        }

        try {
            $media = Storage::store($upload, (int) $context['member']['id']);
        } catch (InvalidArgumentException $exception) {
            Response::error('validation_failed', $exception->getMessage(), 422, [], $request->requestId);
        }

        Response::json([
            'data' => [
                'id' => $media['id'],
                'url' => '/api/v1/media/' . $media['id'],
                'mime' => $media['mime'],
                'width' => $media['width'],
                'height' => $media['height'],
                'size' => $media['size'],
            ],
        ], 201, $request->requestId);
    }

    /** @param array<string, string> $parameters */
    public static function show(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $publicId = $parameters['id'] ?? '';
        if (preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $publicId) !== 1) {
            Response::error('not_found', 'The requested media was not found.', 404, [], $request->requestId);
        }

        $statement = Connection::pdo()->prepare(
            'SELECT media.storage_path, media.mime_type, media.byte_size, media.checksum, '
            . 'EXISTS (SELECT 1 FROM premium_items premium WHERE premium.asset_id = media.id) AS is_premium_asset '
            . 'FROM media_assets media WHERE media.public_id = :public_id LIMIT 1',
        );
        $statement->execute(['public_id' => strtolower($publicId)]);
        $media = $statement->fetch();
        if (!is_array($media) || !in_array($media['mime_type'], ['image/jpeg', 'image/webp'], true)) {
            Response::error('not_found', 'The requested media was not found.', 404, [], $request->requestId);
        }
        if ((bool) $media['is_premium_asset'] && !in_array($context['member']['role'], ['premium', 'admin', 'ellene'], true)) {
            Response::error('premium_required', 'This media is reserved for Premium members.', 403, [], $request->requestId);
        }

        try {
            $path = Storage::resolve((string) $media['storage_path']);
        } catch (Throwable) {
            Response::error('not_found', 'The requested media was not found.', 404, [], $request->requestId);
        }

        $etag = '"' . (string) $media['checksum'] . '"';
        $providedEtags = $request->headers['if-none-match'] ?? '';
        $matches = array_map('trim', explode(',', $providedEtags));

        $notModified = in_array('*', $matches, true) || in_array($etag, $matches, true);
        $stream = null;
        if (!$notModified) {
            $stream = fopen($path, 'rb');
            if ($stream === false) {
                Response::error('not_found', 'The requested media was not found.', 404, [], $request->requestId);
            }
        }

        http_response_code($notModified ? 304 : 200);
        header('Content-Type: ' . $media['mime_type']);
        if (!$notModified) {
            header('Content-Length: ' . (string) filesize($path));
        }
        header('ETag: ' . $etag);
        header('Cache-Control: private, max-age=0, must-revalidate');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('X-Request-Id: ' . $request->requestId);

        if ($notModified) {
            exit;
        }

        while (!feof($stream)) {
            $chunk = fread($stream, 65_536);
            if ($chunk === false) {
                break;
            }
            echo $chunk;
        }
        fclose($stream);
        exit;
    }
}
