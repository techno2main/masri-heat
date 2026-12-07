<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

trait DemoSeederSeedValues
{
private function optionalMediaId(mixed $source): ?int
    {
        if ($source === null) {
            return null;
        }
        if (!is_string($source) || !isset($this->mediaIds[$source])) {
            throw new RuntimeException('A demo content item references an image that was not imported: ' . (string) $source);
        }
        return $this->mediaIds[$source];
    }

/** @param array<string, mixed> $item */
    private function memberId(array $item, string $key): int
    {
        $publicId = $this->text($item, $key);
        if (!isset($this->memberIds[$publicId])) {
            throw new RuntimeException('A demo content item references an unknown member: ' . $publicId);
        }
        return $this->memberIds[$publicId];
    }

/** @param array<string, mixed> $item */
    private function text(array $item, string $key): string
    {
        $value = $item[$key] ?? null;
        if (!is_string($value) || trim($value) === '') {
            throw new RuntimeException('Expected a non-empty string for demo field: ' . $key);
        }
        return $value;
    }

private function demoId(string $sourceId): string
    {
        if (preg_match('/\A[a-z0-9-]{1,26}\z/iD', $sourceId) !== 1) {
            throw new RuntimeException('A demo public ID has an invalid format.');
        }
        return 'demo-' . $sourceId;
    }

private function dateTime(array $item, string $key): string
    {
        try {
            return (new \DateTimeImmutable($this->text($item, $key)))
                ->setTimezone(new \DateTimeZone('UTC'))
                ->format('Y-m-d H:i:s');
        } catch (\Throwable $exception) {
            throw new RuntimeException('Invalid date in demo field: ' . $key, 0, $exception);
        }
    }

private function date(array $item, string $key): string
    {
        try {
            return (new \DateTimeImmutable($this->text($item, $key)))
                ->setTimezone(new \DateTimeZone('UTC'))
                ->format('Y-m-d');
        } catch (\Throwable $exception) {
            throw new RuntimeException('Invalid date in demo field: ' . $key, 0, $exception);
        }
    }

private function durationSeconds(mixed $duration): ?int
    {
        if ($duration === null) {
            return null;
        }
        if (!is_string($duration) || preg_match('/\A([0-9]{1,3}):([0-5][0-9])\z/D', $duration, $parts) !== 1) {
            throw new RuntimeException('Invalid demo duration format.');
        }
        return ((int) $parts[1] * 60) + (int) $parts[2];
    }

private function slug(string $value): string
    {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value);
        $normalized = strtolower(is_string($ascii) ? $ascii : $value);
        $slug = trim((string) preg_replace('/[^a-z0-9]+/', '-', $normalized), '-');
        if ($slug === '' || strlen($slug) > 60) {
            throw new RuntimeException('A product name could not be converted into a valid slug.');
        }
        return $slug;
    }

}
