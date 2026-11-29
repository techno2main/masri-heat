<?php

declare(strict_types=1);

namespace App\Media;

use InvalidArgumentException;
use RuntimeException;

final class ImageProcessor
{
    private const MAX_DIMENSION = 2560;
    private const MAX_PIXELS = 12_000_000;

    /**
     * Re-encodes a supported image, strips metadata, and caps its dimensions.
     *
     * @return array{bytes: string, mime: string, extension: string, width: int, height: int}
     */
    public static function process(string $path, string $detectedMime): array
    {
        $imageInfo = @getimagesize($path);
        if (!is_array($imageInfo) || !isset($imageInfo[0], $imageInfo[1], $imageInfo['mime'])) {
            throw new InvalidArgumentException('The uploaded file is not a valid image.');
        }

        $sourceWidth = (int) $imageInfo[0];
        $sourceHeight = (int) $imageInfo[1];
        $sourceMime = (string) $imageInfo['mime'];
        if (
            $sourceWidth < 1
            || $sourceHeight < 1
            || $sourceWidth * $sourceHeight > self::MAX_PIXELS
            || $sourceMime !== $detectedMime
            || !in_array($sourceMime, ['image/jpeg', 'image/png', 'image/webp'], true)
        ) {
            throw new InvalidArgumentException('The uploaded image format or dimensions are not supported.');
        }

        $source = @imagecreatefromstring((string) file_get_contents($path));
        if (!$source instanceof \GdImage) {
            throw new InvalidArgumentException('The uploaded file could not be decoded as an image.');
        }

        $scale = min(1, self::MAX_DIMENSION / max($sourceWidth, $sourceHeight));
        $width = max(1, (int) floor($sourceWidth * $scale));
        $height = max(1, (int) floor($sourceHeight * $scale));
        $outputMime = $sourceMime === 'image/jpeg' || !function_exists('imagewebp') || !(imagetypes() & IMG_WEBP)
            ? 'image/jpeg'
            : 'image/webp';
        $output = imagecreatetruecolor($width, $height);

        if (!$output instanceof \GdImage) {
            imagedestroy($source);
            throw new RuntimeException('An image buffer could not be allocated.');
        }

        if ($outputMime === 'image/webp') {
            imagealphablending($output, false);
            imagesavealpha($output, true);
            $transparent = imagecolorallocatealpha($output, 0, 0, 0, 127);
            imagefill($output, 0, 0, $transparent);
        } else {
            $white = imagecolorallocate($output, 255, 255, 255);
            imagefill($output, 0, 0, $white);
        }

        $copied = imagecopyresampled(
            $output,
            $source,
            0,
            0,
            0,
            0,
            $width,
            $height,
            $sourceWidth,
            $sourceHeight,
        );
        imagedestroy($source);

        if (!$copied) {
            imagedestroy($output);
            throw new RuntimeException('The uploaded image could not be resized.');
        }

        ob_start();
        $encoded = $outputMime === 'image/webp'
            ? imagewebp($output, null, 86)
            : imagejpeg($output, null, 88);
        $bytes = ob_get_clean();
        imagedestroy($output);

        if (!$encoded || !is_string($bytes) || $bytes === '') {
            throw new RuntimeException('The uploaded image could not be re-encoded.');
        }

        return [
            'bytes' => $bytes,
            'mime' => $outputMime,
            'extension' => $outputMime === 'image/webp' ? 'webp' : 'jpg',
            'width' => $width,
            'height' => $height,
        ];
    }
}
