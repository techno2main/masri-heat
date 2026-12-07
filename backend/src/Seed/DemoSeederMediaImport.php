<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederMediaImport
{
    /** @param list<array<string, mixed>> $members */
    private function importMedia(array $members): void
    {
        $elleneId = $this->memberIds['ellene'];
        $sourceDirectory = $this->projectRoot . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'demo';
        $storageRoot = Storage::storageRoot();
        $demoDirectory = $storageRoot . DIRECTORY_SEPARATOR . 'demo';
        if (!is_dir($demoDirectory) && !mkdir($demoDirectory, 0770, true) && !is_dir($demoDirectory)) {
            throw new RuntimeException('The private demo media directory could not be created.');
        }

        foreach (self::IMAGE_FILES as $fileName) {
            $source = $sourceDirectory . DIRECTORY_SEPARATOR . $fileName;
            if (!is_file($source)) {
                throw new RuntimeException('Required demo image not found: public/demo/' . $fileName);
            }

            $target = $demoDirectory . DIRECTORY_SEPARATOR . $fileName;
            $sourceChecksum = hash_file('sha256', $source);
            if (!is_string($sourceChecksum)) {
                throw new RuntimeException('Could not calculate the checksum for public/demo/' . $fileName);
            }
            if (!is_file($target) || hash_file('sha256', $target) !== $sourceChecksum) {
                $temporary = $target . '.' . bin2hex(random_bytes(6)) . '.tmp';
                if (!copy($source, $temporary) || !rename($temporary, $target)) {
                    @unlink($temporary);
                    throw new RuntimeException('Could not copy the private demo image: ' . $fileName);
                }
            }

            $fileInfo = new \finfo(FILEINFO_MIME_TYPE);
            $mime = $fileInfo->file($target);
            $imageInfo = @getimagesize($target);
            if (
                !in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)
                || !is_array($imageInfo)
                || !isset($imageInfo[0], $imageInfo[1])
            ) {
                throw new RuntimeException('Unsupported or invalid demo image: ' . $fileName);
            }

            $publicId = 'demo-media-' . pathinfo($fileName, PATHINFO_FILENAME);
            $storagePath = 'demo/' . $fileName;
            $size = filesize($target);
            if (!is_int($size)) {
                throw new RuntimeException('Could not read the size of demo image: ' . $fileName);
            }

            $insert = $this->pdo->prepare(
                'INSERT INTO media_assets '
                . '(public_id, owner_id, storage_path, mime_type, byte_size, width, height, checksum) '
                . 'VALUES (:public_id, :owner_id, :storage_path, :mime_type, :byte_size, :width, :height, :checksum) '
                . 'ON DUPLICATE KEY UPDATE owner_id = VALUES(owner_id), storage_path = VALUES(storage_path), '
                . 'mime_type = VALUES(mime_type), byte_size = VALUES(byte_size), width = VALUES(width), '
                . 'height = VALUES(height), checksum = VALUES(checksum)',
            );
            $insert->execute([
                'public_id' => $publicId,
                'owner_id' => $elleneId,
                'storage_path' => $storagePath,
                'mime_type' => $mime,
                'byte_size' => $size,
                'width' => (int) $imageInfo[0],
                'height' => (int) $imageInfo[1],
                'checksum' => $sourceChecksum,
            ]);

            $find = $this->pdo->prepare('SELECT id FROM media_assets WHERE public_id = :public_id');
            $find->execute(['public_id' => $publicId]);
            $mediaId = $find->fetchColumn();
            if ($mediaId === false) {
                throw new RuntimeException('Could not retrieve imported demo media: ' . $fileName);
            }
            $this->mediaIds['/demo/' . $fileName] = (int) $mediaId;
            $this->mediaIds[$fileName] = (int) $mediaId;
        }

        $updateCover = $this->pdo->prepare(
            'UPDATE members SET cover_url = :cover_url '
            . 'WHERE public_id = :public_id AND cover_url = :legacy_cover',
        );
        foreach ($members as $member) {
            $memberId = $this->text($member, 'id');
            $cover = $member['cover'] ?? null;
            if (!is_string($cover) || !isset($this->mediaIds[$cover])) {
                continue;
            }
            $updateCover->execute([
                'cover_url' => '/api/v1/media/' . $this->mediaPublicId($cover),
                'public_id' => $memberId,
                'legacy_cover' => $cover,
            ]);
        }
    }

private function mediaPublicId(string $source): string
    {
        $fileName = basename($source);
        return 'demo-media-' . pathinfo($fileName, PATHINFO_FILENAME);
    }

}
