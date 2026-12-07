<?php

declare(strict_types=1);

namespace App\Domain;

use App\Auth\Passwords;
use App\Auth\Sessions;
use App\Db\Connection;
use App\Support\Ulid;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;
use Throwable;

trait AdminModerationQueues
{
public static function moderationQueue(array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if (($filters['id'] ?? '') !== '') {
            $where[] = 'p.public_id = :public_id';
            $params['public_id'] = $filters['id'];
        }
        if (($filters['status'] ?? '') !== '') {
            $where[] = 'p.status = :status';
            $params['status'] = $filters['status'];
        }
        if (($filters['category'] ?? '') !== '') {
            $where[] = 'p.category = :category';
            $params['category'] = $filters['category'];
        }
        if (($filters['q'] ?? '') !== '') {
            $where[] = '(p.body LIKE :body OR author.display_name LIKE :name OR author.username LIKE :username)';
            $like = '%' . $filters['q'] . '%';
            $params += ['body' => $like, 'name' => $like, 'username' => $like];
        }
        if (($filters['from'] ?? '') !== '') {
            $where[] = 'p.created_at >= :from_date';
            $params['from_date'] = $filters['from'] . ' 00:00:00';
        }
        if (($filters['to'] ?? '') !== '') {
            $where[] = 'p.created_at < DATE_ADD(:to_date, INTERVAL 1 DAY)';
            $params['to_date'] = $filters['to'] . ' 00:00:00';
        }
        $filter = $where === [] ? '1=1' : implode(' AND ', $where);
        $count = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM posts p INNER JOIN members author ON author.id = p.author_id WHERE ' . $filter,
        );
        $count->execute($params);
        $query = Connection::pdo()->prepare(
            'SELECT p.id, p.public_id, p.category, p.body, p.created_at, p.status, p.reactions_count, p.comments_count, '
            . 'author.public_id AS author_public_id, author.display_name AS author_display_name, '
            . 'author.username AS author_username, author.role AS author_role, media.public_id AS media_public_id '
            . 'FROM posts p INNER JOIN members author ON author.id = p.author_id '
            . 'LEFT JOIN media_assets media ON media.id = p.media_id WHERE ' . $filter . ' '
            . 'ORDER BY p.created_at DESC, p.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $posts = array_map(static fn (array $row): array => self::postDto($row) + [
            'authorName' => (string) $row['author_display_name'],
            'authorUsername' => (string) $row['author_username'],
            'authorRole' => (string) $row['author_role'],
        ], $query->fetchAll());
        return ['posts' => $posts, 'total' => (int) $count->fetchColumn()];
    }

public static function moderationComments(array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if (($filters['id'] ?? '') !== '') {
            $where[] = 'c.public_id = :public_id';
            $params['public_id'] = $filters['id'];
        }
        if (($filters['status'] ?? '') !== '') {
            $where[] = 'c.status = :status';
            $params['status'] = $filters['status'];
        }
        if (($filters['q'] ?? '') !== '') {
            $where[] = 'c.body LIKE :body';
            $params['body'] = '%' . $filters['q'] . '%';
        }
        if (($filters['author'] ?? '') !== '') {
            $where[] = '(author.display_name LIKE :name OR author.username LIKE :username OR author.public_id LIKE :author_id)';
            $like = '%' . $filters['author'] . '%';
            $params += ['name' => $like, 'username' => $like, 'author_id' => $like];
        }
        if (($filters['module'] ?? '') !== '' && $filters['module'] !== 'wall') {
            $where[] = '1 = 0';
        }
        if (($filters['post'] ?? '') !== '') {
            $where[] = '(p.public_id = :post_id OR p.category = :category)';
            $params['post_id'] = $filters['post'];
            $params['category'] = $filters['post'];
        }
        if (($filters['from'] ?? '') !== '') {
            $where[] = 'c.created_at >= :from_date';
            $params['from_date'] = $filters['from'] . ' 00:00:00';
        }
        if (($filters['to'] ?? '') !== '') {
            $where[] = 'c.created_at < DATE_ADD(:to_date, INTERVAL 1 DAY)';
            $params['to_date'] = $filters['to'] . ' 00:00:00';
        }
        $filter = $where === [] ? '1=1' : implode(' AND ', $where);
        $count = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM comments c INNER JOIN members author ON author.id = c.author_id '
            . 'INNER JOIN posts p ON p.id = c.post_id WHERE ' . $filter,
        );
        $count->execute($params);
        $query = Connection::pdo()->prepare(
            'SELECT c.id, c.public_id, c.body, c.created_at, c.status, author.public_id AS author_public_id, '
            . 'author.display_name AS author_display_name, author.username AS author_username, p.public_id AS post_public_id, '
            . 'p.body AS post_body, p.category AS post_category, p.status AS post_status '
            . 'FROM comments c INNER JOIN members author ON author.id = c.author_id '
            . 'INNER JOIN posts p ON p.id = c.post_id WHERE ' . $filter . ' '
            . 'ORDER BY c.created_at DESC, c.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $comments = array_map(static fn (array $row): array => [
            'id' => (string) $row['public_id'],
            'text' => (string) $row['body'],
            'createdAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime((string) $row['created_at'] . ' UTC')),
            'status' => (string) $row['status'],
            'authorId' => (string) $row['author_public_id'],
            'authorName' => (string) $row['author_display_name'],
            'authorUsername' => (string) $row['author_username'],
            'postId' => (string) $row['post_public_id'],
            'postText' => (string) $row['post_body'],
            'postCategory' => (string) $row['post_category'],
            'postStatus' => (string) $row['post_status'],
        ], $query->fetchAll());
        return ['comments' => $comments, 'total' => (int) $count->fetchColumn()];
    }

public static function moderationHistory(string $type, string $publicId, int $page, int $perPage): array|null
    {
        $table = $type === 'post' ? 'posts' : 'comments';
        $lookup = Connection::pdo()->prepare('SELECT id FROM ' . $table . ' WHERE public_id = :public_id LIMIT 1');
        $lookup->execute(['public_id' => $publicId]);
        $targetId = $lookup->fetchColumn();
        if ($targetId === false) return null;

        $actions = $type === 'post'
            ? "(action LIKE 'post.moderate.%' OR action IN ('post.approve', 'post.remove'))"
            : "action LIKE 'comment.moderate.%'";
        $count = Connection::pdo()->prepare('SELECT COUNT(*) FROM audit_log WHERE target_type = :type AND target_id = :target AND ' . $actions);
        $count->execute(['type' => $type, 'target' => (int) $targetId]);
        $query = Connection::pdo()->prepare(
            'SELECT a.action, a.payload, a.created_at, actor.display_name AS actor_name '
            . 'FROM audit_log a LEFT JOIN members actor ON actor.id = a.actor_id '
            . 'WHERE a.target_type = :type AND a.target_id = :target AND ' . $actions
            . ' ORDER BY a.created_at DESC, a.id DESC LIMIT :limit OFFSET :offset',
        );
        $query->bindValue(':type', $type, PDO::PARAM_STR);
        $query->bindValue(':target', (int) $targetId, PDO::PARAM_INT);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $entries = array_map(static function (array $row): array {
            $payload = is_string($row['payload']) ? json_decode($row['payload'], true) : [];
            $action = (string) $row['action'];
            $decision = str_starts_with($action, 'post.moderate.') || str_starts_with($action, 'comment.moderate.')
                ? substr($action, strrpos($action, '.') + 1)
                : ($action === 'post.approve' ? 'restore' : 'remove');
            return [
                'action' => $decision,
                'actorName' => $row['actor_name'] === null ? null : (string) $row['actor_name'],
                'reason' => is_array($payload) && is_string($payload['reason'] ?? null) ? $payload['reason'] : '',
                'previousStatus' => is_array($payload) && is_string($payload['previousStatus'] ?? null) ? $payload['previousStatus'] : null,
                'status' => is_array($payload) && is_string($payload['status'] ?? null) ? $payload['status'] : null,
                'createdAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime((string) $row['created_at'] . ' UTC')),
            ];
        }, $query->fetchAll());
        return ['entries' => $entries, 'total' => (int) $count->fetchColumn()];
    }

}
