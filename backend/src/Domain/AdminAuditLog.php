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

trait AdminAuditLog
{
public static function auditLog(int $page, int $perPage, array $filters = []): array
    {
        $where = [];
        $params = [];
        if (($filters['actor'] ?? '') !== '') {
            $where[] = 'actor.public_id LIKE :actor';
            $params['actor'] = '%' . $filters['actor'] . '%';
        }
        if (($filters['action'] ?? '') !== '') {
            $where[] = 'a.action LIKE :action';
            $params['action'] = '%' . $filters['action'] . '%';
        }
        if (($filters['targetType'] ?? '') !== '') {
            $where[] = 'a.target_type = :target_type';
            $params['target_type'] = $filters['targetType'];
        }
        if (($filters['from'] ?? '') !== '') {
            $where[] = 'a.created_at >= :date_from';
            $params['date_from'] = $filters['from'] . ' 00:00:00';
        }
        if (($filters['to'] ?? '') !== '') {
            $where[] = 'a.created_at < DATE_ADD(:date_to, INTERVAL 1 DAY)';
            $params['date_to'] = $filters['to'] . ' 00:00:00';
        }
        $condition = $where === [] ? '1=1' : implode(' AND ', $where);
        $pdo = Connection::pdo();
        $count = $pdo->prepare(
            'SELECT COUNT(*) FROM audit_log a LEFT JOIN members actor ON actor.id = a.actor_id WHERE ' . $condition,
        );
        $count->execute($params);
        $query = $pdo->prepare(
            'SELECT a.action, a.target_type, a.target_id, a.created_at, actor.public_id AS actor_id '
            . 'FROM audit_log a LEFT JOIN members actor ON actor.id = a.actor_id WHERE ' . $condition
            . ' ORDER BY a.created_at DESC, a.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $entries = array_map(static fn (array $row): array => [
            'action' => (string) $row['action'],
            'targetType' => (string) $row['target_type'],
            'targetId' => $row['target_id'] === null ? null : (int) $row['target_id'],
            'actorId' => $row['actor_id'] === null ? null : (string) $row['actor_id'],
            'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime((string) $row['created_at'] . ' UTC')),
        ], $query->fetchAll());
        return ['entries' => $entries, 'total' => (int) $count->fetchColumn()];
    }

private static function audit(PDO $pdo, int $actorId, string $action, string $type, int $targetId, array $payload, string $ip): void
    {
        $statement = $pdo->prepare('INSERT INTO audit_log (actor_id, action, target_type, target_id, payload, ip_address) VALUES (:actor, :action, :type, :target, :payload, :ip)');
        $statement->bindValue(':actor', $actorId, PDO::PARAM_INT);
        $statement->bindValue(':action', $action, PDO::PARAM_STR);
        $statement->bindValue(':type', $type, PDO::PARAM_STR);
        $statement->bindValue(':target', $targetId, PDO::PARAM_INT);
        $statement->bindValue(':payload', json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), PDO::PARAM_STR);
        $packed = @inet_pton($ip);
        $statement->bindValue(':ip', $packed === false ? null : $packed, $packed === false ? PDO::PARAM_NULL : PDO::PARAM_LOB);
        $statement->execute();
    }

}
