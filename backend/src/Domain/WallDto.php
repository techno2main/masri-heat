<?php

declare(strict_types=1);

namespace App\Domain;

use DateTimeImmutable;
use DateTimeZone;

final class WallDto
{
    /** @param array<string, mixed> $row
     *  @return array{id: string, authorId: string, text: string, createdAt: string}
     */
    public static function comment(array $row): array
    {
        return [
            'id' => (string) $row['public_id'],
            'authorId' => (string) $row['author_public_id'],
            'text' => (string) $row['body'],
            'createdAt' => self::dateTime((string) $row['created_at']),
        ];
    }

    /** @param array<string, mixed> $row
     *  @param list<array<string, mixed>> $comments
     *  @return array<string, mixed>
     */
    public static function post(array $row, array $comments, bool $reacted): array
    {
        return [
            'id' => (string) $row['public_id'],
            'authorId' => (string) $row['author_public_id'],
            'text' => (string) $row['body'],
            'image' => is_string($row['media_public_id'] ?? null)
                ? '/api/v1/media/' . $row['media_public_id']
                : null,
            'mediaUrl' => is_string($row['media_public_id'] ?? null) ? '/api/v1/media/' . $row['media_public_id'] : null,
            'mediaType' => is_string($row['media_mime'] ?? null) && str_starts_with((string) $row['media_mime'], 'video/') ? 'video' : 'image',
            'mediaPositionX' => (int) ($row['media_position_x'] ?? 50),
            'mediaPositionY' => (int) ($row['media_position_y'] ?? 50),
            'mediaZoom' => (int) ($row['media_zoom'] ?? 100),
            'category' => (string) $row['category'],
            'categoryTitle' => is_string($row['category_title'] ?? null) ? $row['category_title'] : null,
            'categoryTitleFr' => is_string($row['category_title_fr'] ?? null) ? $row['category_title_fr'] : null,
            'createdAt' => self::dateTime((string) $row['created_at']),
            'reactions' => (int) $row['reactions_count'],
            'reacted' => $reacted,
            'comments' => $comments,
            'commentsCount' => (int) $row['comments_count'],
        ];
    }

    private static function dateTime(string $value): string
    {
        return (new DateTimeImmutable($value, new DateTimeZone('UTC')))
            ->setTimezone(new DateTimeZone('UTC'))
            ->format('Y-m-d\TH:i:s\Z');
    }
}
