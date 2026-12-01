<?php

declare(strict_types=1);

namespace App\Media;

use App\Db\Connection;
use App\Support\Env;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

final class Storage
{
    /**
     * Stores a validated image or video upload and returns its public metadata.
     *
     * @param array<string, mixed> $upload PHP upload entry, normally $_FILES['file']
     * @return array{id: string, storagePath: string, mime: string, size: int, width: ?int, height: ?int, checksum: string}
     */
    public static function store(array $upload, ?int $ownerId = null): array
    {
        if ($ownerId !== null && $ownerId < 1) {
            throw new InvalidArgumentException('A valid media owner is required.');
        }

        $error = filter_var($upload['error'] ?? null, FILTER_VALIDATE_INT);
        $temporaryPath = $upload['tmp_name'] ?? null;
        if ($error !== UPLOAD_ERR_OK || !is_string($temporaryPath) || !is_uploaded_file($temporaryPath)) {
            throw new InvalidArgumentException('A valid uploaded file is required.');
        }

        $size = filesize($temporaryPath);
        $maxBytes = filter_var(
            Env::get('MAX_UPLOAD_BYTES', '52428800'),
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 50_000_000]],
        );
        if ($maxBytes === false) {
            throw new RuntimeException('MAX_UPLOAD_BYTES must be a positive integer.');
        }
        if (!is_int($size) || $size < 1 || $size > $maxBytes) {
            throw new InvalidArgumentException('The uploaded file exceeds the allowed size.');
        }

        $fileInfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $fileInfo->file($temporaryPath);
        if (!is_string($detectedMime)) {
            throw new InvalidArgumentException('The uploaded file format is not supported.');
        }

        if (in_array($detectedMime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            $processed = ImageProcessor::process($temporaryPath, $detectedMime);
            if (strlen($processed['bytes']) > $maxBytes) {
                throw new InvalidArgumentException('The processed image exceeds the allowed size.');
            }
            $bytes = $processed['bytes'];
            $mime = $processed['mime'];
            $extension = $processed['extension'];
            $width = $processed['width'];
            $height = $processed['height'];
        } elseif (in_array($detectedMime, ['video/mp4', 'video/webm'], true)) {
            $bytes = file_get_contents($temporaryPath);
            if (!is_string($bytes) || $bytes === '') {
                throw new InvalidArgumentException('The uploaded video could not be read.');
            }
            $mime = $detectedMime;
            $extension = $detectedMime === 'video/mp4' ? 'mp4' : 'webm';
            $width = null;
            $height = null;
        } else {
            throw new InvalidArgumentException('Only JPEG, PNG, WebP, MP4 and WebM files are accepted.');
        }

        $checksum = hash('sha256', $bytes);
        $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        $relativePath = $now->format('Y/m') . '/' . $checksum . '.' . $extension;
        $root = self::storageRoot();
        $target = $root . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
        $directory = dirname($target);
        if (!is_dir($directory) && !mkdir($directory, 0770, true) && !is_dir($directory)) {
            throw new RuntimeException('The media storage directory could not be created.');
        }

        $temporaryTarget = $target . '.' . bin2hex(random_bytes(6)) . '.tmp';
        $createdFile = false;
        if (is_file($target)) {
            if (hash_file('sha256', $target) !== $checksum) {
                throw new RuntimeException('A different file already exists at the checksum path.');
            }
        } else {
            if (file_put_contents($temporaryTarget, $bytes, LOCK_EX) !== strlen($bytes)) {
                @unlink($temporaryTarget);
                throw new RuntimeException('The media file could not be written.');
            }
            if (!rename($temporaryTarget, $target)) {
                @unlink($temporaryTarget);
                if (!is_file($target) || hash_file('sha256', $target) !== $checksum) {
                    throw new RuntimeException('The media file could not be moved into storage.');
                }
            } else {
                $createdFile = true;
            }
        }

        $publicId = bin2hex(random_bytes(16));
        try {
            $statement = Connection::pdo()->prepare(
                'INSERT INTO media_assets '
                . '(public_id, owner_id, storage_path, mime_type, byte_size, width, height, checksum) '
                . 'VALUES (:public_id, :owner_id, :storage_path, :mime_type, :byte_size, :width, :height, :checksum)',
            );
            $statement->execute([
                'public_id' => $publicId,
                'owner_id' => $ownerId,
                'storage_path' => $relativePath,
                'mime_type' => $mime,
                'byte_size' => strlen($bytes),
                'width' => $width,
                'height' => $height,
                'checksum' => $checksum,
            ]);
        } catch (Throwable $exception) {
            if ($createdFile) {
                @unlink($target);
            }
            throw $exception;
        }

        return [
            'id' => $publicId,
            'storagePath' => $relativePath,
            'mime' => $mime,
            'size' => strlen($bytes),
            'width' => $width,
            'height' => $height,
            'checksum' => $checksum,
        ];
    }

    /** Resolves a stored relative path while rejecting traversal and symlink escapes. */
    public static function resolve(string $relativePath): string
    {
        if ($relativePath === '' || str_contains($relativePath, "\0") || str_contains($relativePath, '\\')) {
            throw new InvalidArgumentException('The media path is invalid.');
        }

        $segments = explode('/', $relativePath);
        foreach ($segments as $segment) {
            if ($segment === '' || $segment === '.' || $segment === '..') {
                throw new InvalidArgumentException('The media path is invalid.');
            }
        }

        $root = realpath(self::storageRoot());
        $path = realpath(self::storageRoot() . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath));
        if ($root === false || $path === false || !str_starts_with($path, $root . DIRECTORY_SEPARATOR) || !is_file($path)) {
            throw new RuntimeException('The media file is unavailable.');
        }

        return $path;
    }

    public static function storageRoot(): string
    {
        $configured = Env::get('MEDIA_PATH', 'backend/storage/media');
        if ($configured === null || trim($configured) === '') {
            throw new RuntimeException('MEDIA_PATH must be configured.');
        }

        $configured = trim($configured);
        if (preg_match('/\A(?:[A-Za-z]:[\\\\\/]|\\\\\\\\)/', $configured) === 1) {
            return rtrim($configured, '\\/');
        }

        return dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $configured);
    }
}
