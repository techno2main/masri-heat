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

trait AdminBadgeAdministration
{
public static function badges(): array
    {
        $query = Connection::pdo()->query(
            'SELECT b.code FROM badges b WHERE b.active = 1 '
            . 'OR EXISTS (SELECT 1 FROM member_badges mb WHERE mb.badge_id = b.id) '
            . 'ORDER BY b.sort_order, b.code',
        );
        return array_map('strval', $query->fetchAll(PDO::FETCH_COLUMN));
    }

public static function badgeCatalog(bool $activeOnly = false): array
    {
        $where = $activeOnly ? 'WHERE b.active = 1' : '';
        $query = Connection::pdo()->query(
            'SELECT b.code, b.label_en, b.label_fr, b.label_es, b.sort_order, b.active, '
            . '(SELECT COUNT(*) FROM member_badges mb WHERE mb.badge_id = b.id) AS assigned_count '
            . 'FROM badges b ' . $where . ' ORDER BY b.sort_order, b.code',
        );
        return array_map(static fn (array $row): array => [
            'code' => (string) $row['code'],
            'labelEn' => (string) $row['label_en'],
            'labelFr' => (string) $row['label_fr'],
            'labelEs' => (string) $row['label_es'],
            'sortOrder' => (int) $row['sort_order'],
            'active' => (bool) $row['active'],
            'assignedCount' => (int) $row['assigned_count'],
        ], $query->fetchAll());
    }

public static function saveBadge(?string $oldCode, array $badge): array|string
    {
        $pdo = Connection::pdo();
        try {
            if ($oldCode === null) {
                $query = $pdo->prepare(
                    'INSERT INTO badges (code, label_en, label_fr, label_es, sort_order, active) '
                    . 'VALUES (:code, :label_en, :label_fr, :label_es, :sort_order, :active)',
                );
            } else {
                $query = $pdo->prepare(
                    'UPDATE badges SET code=:code, label_en=:label_en, label_fr=:label_fr, '
                    . 'label_es=:label_es, sort_order=:sort_order, active=:active WHERE code=:old_code',
                );
            }
            $params = [
                'code' => $badge['code'], 'label_en' => $badge['labelEn'],
                'label_fr' => $badge['labelFr'], 'label_es' => $badge['labelEs'],
                'sort_order' => $badge['sortOrder'], 'active' => $badge['active'] ? 1 : 0,
            ];
            if ($oldCode !== null) $params['old_code'] = $oldCode;
            $query->execute($params);
            if ($oldCode !== null && $query->rowCount() === 0) {
                $exists = $pdo->prepare('SELECT 1 FROM badges WHERE code = :code');
                $exists->execute(['code' => $oldCode]);
                if ($exists->fetchColumn() === false) return 'not_found';
            }
            self::normalizeBadgeOrders($pdo, (string) $badge['code']);
            return self::badgeByCode((string) $badge['code']);
        } catch (\PDOException $exception) {
            if ((string) $exception->getCode() === '23000') return 'duplicate';
            throw $exception;
        }
    }

public static function deleteBadge(string $code): string
    {
        $pdo = Connection::pdo();
        $query = $pdo->prepare('SELECT id FROM badges WHERE code = :code');
        $query->execute(['code' => $code]);
        $id = $query->fetchColumn();
        if ($id === false) return 'not_found';
        $assigned = $pdo->prepare('SELECT COUNT(*) FROM member_badges WHERE badge_id = :id');
        $assigned->execute(['id' => $id]);
        if ((int) $assigned->fetchColumn() > 0) return 'in_use';
        $delete = $pdo->prepare('DELETE FROM badges WHERE id = :id');
        $delete->execute(['id' => $id]);
        self::normalizeBadgeOrders($pdo);
        return 'deleted';
    }

private static function normalizeBadgeOrders(PDO $pdo, string $preferredCode = ''): void
    {
        $query = $pdo->prepare(
            'SELECT code FROM badges ORDER BY sort_order, CASE WHEN code = :preferred THEN 0 ELSE 1 END, code',
        );
        $query->execute(['preferred' => $preferredCode]);
        $codes = $query->fetchAll(PDO::FETCH_COLUMN);
        $update = $pdo->prepare('UPDATE badges SET sort_order = :sort_order WHERE code = :code');
        foreach ($codes as $index => $code) {
            $update->execute(['sort_order' => $index + 1, 'code' => $code]);
        }
    }

private static function badgeByCode(string $code): ?array
    {
        $query = Connection::pdo()->prepare(
            'SELECT code, label_en, label_fr, label_es, sort_order, active, '
            . '(SELECT COUNT(*) FROM member_badges mb WHERE mb.badge_id = badges.id) AS assigned_count '
            . 'FROM badges WHERE code = :code',
        );
        $query->execute(['code' => $code]);
        $row = $query->fetch();
        return is_array($row) ? [
            'code' => (string) $row['code'], 'labelEn' => (string) $row['label_en'],
            'labelFr' => (string) $row['label_fr'], 'labelEs' => (string) $row['label_es'],
            'sortOrder' => (int) $row['sort_order'], 'active' => (bool) $row['active'],
            'assignedCount' => (int) $row['assigned_count'],
        ] : null;
    }

}
