<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

trait PostsPostQueries
{
    /** @return array{posts: list<array<string, mixed>>, total: int} */
    public static function search(
        ?string $category,
        ?string $author,
        int $page,
        int $perPage,
        int $viewerId,
    ): array {
        $where = ["p.status = 'published'", "author.status = 'active'"];
        $parameters = [];
        if ($category !== null) {
            $where[] = 'p.category = :category';
            $parameters['category'] = $category;
        }
        if ($author !== null) {
            $where[] = '(author.public_id = :author_public_id OR author.username = :author_username)';
            $parameters['author_public_id'] = $author;
            $parameters['author_username'] = $author;
        }
        $whereSql = implode(' AND ', $where);

        $count = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM posts p INNER JOIN members author ON author.id = p.author_id WHERE ' . $whereSql,
        );
        $count->execute($parameters);
        $total = (int) $count->fetchColumn();

        $statement = Connection::pdo()->prepare(
            self::selectPostDto() . ' WHERE ' . $whereSql
            . ' ORDER BY p.created_at DESC, p.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($parameters as $name => $value) {
            $statement->bindValue(':' . $name, $value, PDO::PARAM_STR);
        }
        $statement->bindValue(':viewer_id', $viewerId, PDO::PARAM_INT);
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();
        $rows = $statement->fetchAll();
        $commentRows = Comments::recentForPosts(
            array_map(static fn (array $row): int => (int) $row['internal_id'], $rows),
            20,
        );

        return [
            'posts' => array_map(
                static fn (array $row): array => WallDto::post(
                    $row,
                    $commentRows[(int) $row['internal_id']] ?? [],
                    (bool) $row['reacted'],
                ),
                $rows,
            ),
            'total' => $total,
        ];
    }

/** Returns null when the post is missing, removed, or its author is inactive. */
    public static function find(string $publicId, int $viewerId): ?array
    {
        $statement = Connection::pdo()->prepare(
            self::selectPostDto()
            . " WHERE p.public_id = :public_id AND p.status = 'published' AND author.status = 'active' LIMIT 1",
        );
        $statement->bindValue(':public_id', $publicId, PDO::PARAM_STR);
        $statement->bindValue(':viewer_id', $viewerId, PDO::PARAM_INT);
        $statement->execute();
        $row = $statement->fetch();
        if (!is_array($row)) {
            return null;
        }

        $comments = Comments::recentForPosts([(int) $row['internal_id']], 50);
        return WallDto::post($row, $comments[(int) $row['internal_id']] ?? [], (bool) $row['reacted']);
    }

}
