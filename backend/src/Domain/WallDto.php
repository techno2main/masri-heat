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
            'category' => (string) $row['category'],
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
