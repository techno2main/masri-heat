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
use RuntimeException;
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
        $uploadError = filter_var($upload['error'] ?? null, FILTER_VALIDATE_INT);
        if (in_array($uploadError, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
            Response::error('upload_too_large', 'The uploaded file exceeds the allowed size.', 413, [], $request->requestId);
        }

        try {
            $media = Storage::store($upload, (int) $context['member']['id']);
        } catch (InvalidArgumentException $exception) {
            Response::error('validation_failed', $exception->getMessage(), 422, [], $request->requestId);
        } catch (RuntimeException) {
            Response::error('server_error', 'Media uploads are temporarily unavailable.', 503, [], $request->requestId);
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
            'SELECT media.storage_path, media.mime_type, media.byte_size, media.checksum, media.owner_id, '
            . 'EXISTS (SELECT 1 FROM premium_items premium WHERE premium.asset_id = media.id) AS is_premium_asset, '
            . 'EXISTS (SELECT 1 FROM gallery_items creation WHERE (creation.media_id = media.id OR creation.thumbnail_media_id = media.id) '
            . "AND (creation.section = 'sanctuary' OR creation.status <> 'published')) AS is_private_creation, "
            . 'EXISTS (SELECT 1 FROM gallery_items creation WHERE (creation.media_id = media.id OR creation.thumbnail_media_id = media.id) '
            . "AND creation.section = 'sanctuary') AS is_sanctuary_creation "
            . 'FROM media_assets media WHERE media.public_id = :public_id LIMIT 1',
        );
        $statement->execute(['public_id' => strtolower($publicId)]);
        $media = $statement->fetch();
        if (!is_array($media) || !in_array($media['mime_type'], ['image/jpeg', 'image/webp', 'video/mp4', 'video/webm'], true)) {
            Response::error('not_found', 'The requested media was not found.', 404, [], $request->requestId);
        }
        if ((bool) $media['is_premium_asset'] && !in_array($context['member']['role'], ['premium', 'admin', 'ellene'], true)) {
            Response::error('premium_required', 'This media is reserved for Premium members.', 403, [], $request->requestId);
        }
        if ((bool) $media['is_private_creation']) {
            $isStaff = in_array($context['member']['role'], ['admin', 'ellene'], true);
            $isPremium = in_array($context['member']['role'], ['premium', 'admin', 'ellene'], true);
            $isOwner = (int) $media['owner_id'] === (int) $context['member']['id'];
            $isSanctuaryCreation = (bool) $media['is_sanctuary_creation'];
            if (($isSanctuaryCreation && !$isPremium) || (!$isSanctuaryCreation && !$isOwner && !$isStaff)) {
                Response::error('premium_required', 'This creation is not available to your account.', 403, [], $request->requestId);
            }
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
        $fileSize = (int) filesize($path);
        $rangeStart = 0;
        $rangeEnd = max(0, $fileSize - 1);
        $rangeHeader = $request->headers['range'] ?? '';
        $isVideo = str_starts_with((string) $media['mime_type'], 'video/');
        $rangeMatched = $isVideo && preg_match('/\Abytes=(\d*)-(\d*)\z/D', $rangeHeader, $range) === 1;
        if (!$notModified && $rangeMatched) {
            if ($range[1] === '' && $range[2] === '') {
                Response::error('validation_failed', 'The requested media range is invalid.', 416, [], $request->requestId);
            }
            if ($range[1] === '') {
                $suffixLength = (int) $range[2];
                $rangeStart = max(0, $fileSize - $suffixLength);
            } else {
                $rangeStart = (int) $range[1];
                if ($range[2] !== '') $rangeEnd = min($rangeEnd, (int) $range[2]);
            }
            if ($rangeStart >= $fileSize || $rangeEnd < $rangeStart) {
                http_response_code(416);
                header('Content-Range: bytes */' . $fileSize);
                header('X-Request-Id: ' . $request->requestId);
                exit;
            }
            $rangeEnd = min($rangeEnd, $fileSize - 1);
        }
        $partial = !$notModified && $rangeMatched;
        $stream = null;
        if (!$notModified) {
            $stream = fopen($path, 'rb');
            if ($stream === false) {
                Response::error('not_found', 'The requested media was not found.', 404, [], $request->requestId);
            }
            if ($rangeStart > 0 && fseek($stream, $rangeStart) !== 0) {
                fclose($stream);
                Response::error('not_found', 'The requested media could not be read.', 404, [], $request->requestId);
            }
        }

        http_response_code($notModified ? 304 : ($partial ? 206 : 200));
        header('Content-Type: ' . $media['mime_type']);
        if ($isVideo) header('Accept-Ranges: bytes');
        if (!$notModified) {
            $contentLength = $rangeEnd - $rangeStart + 1;
            header('Content-Length: ' . $contentLength);
            if ($partial) header('Content-Range: bytes ' . $rangeStart . '-' . $rangeEnd . '/' . $fileSize);
        }
        header('ETag: ' . $etag);
        header('Cache-Control: private, max-age=0, must-revalidate');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('X-Request-Id: ' . $request->requestId);

        if ($notModified) {
            exit;
        }

        $remaining = $contentLength;
        while ($remaining > 0 && !feof($stream)) {
            $chunk = fread($stream, min(65_536, $remaining));
            if ($chunk === false) {
                break;
            }
            echo $chunk;
            $remaining -= strlen($chunk);
        }
        fclose($stream);
        exit;
    }
}
