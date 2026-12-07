<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

trait ShopOrderHistory
{
public static function orders(int $memberId, bool $admin, int $page, int $perPage): array
    {
        $where = $admin ? '1=1' : 'member_id = :member';
        $statement = Connection::pdo()->prepare("SELECT id FROM orders WHERE $where ORDER BY placed_at DESC, id DESC LIMIT :limit OFFSET :offset");
        if (!$admin) $statement->bindValue(':member', $memberId, PDO::PARAM_INT);
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();
        return array_map(static fn (array $row): array => self::order($memberId, (int) $row['id']), $statement->fetchAll());
    }

public static function orderForMember(int $memberId, bool $admin, string $publicId): ?array
    {
        $query = Connection::pdo()->prepare('SELECT id, member_id FROM orders WHERE public_id = :id LIMIT 1');
        $query->execute(['id' => $publicId]);
        $row = $query->fetch();
        return is_array($row) && ($admin || (int) $row['member_id'] === $memberId) ? self::order($memberId, (int) $row['id']) : null;
    }

private static function order(int $memberId, int $orderId): array
    {
        $query = Connection::pdo()->prepare('SELECT public_id, member_id, status, subtotal, total, currency, placed_at FROM orders WHERE id = :id');
        $query->execute(['id' => $orderId]);
        $row = $query->fetch();
        if (!is_array($row)) return [];
        $lines = Connection::pdo()->prepare('SELECT product_name, unit_price, quantity, is_digital FROM order_items WHERE order_id = :id ORDER BY id');
        $lines->execute(['id' => $orderId]);
        return ['id' => (string) $row['public_id'], 'status' => (string) $row['status'], 'subtotal' => (string) $row['subtotal'], 'total' => (string) $row['total'], 'currency' => (string) $row['currency'], 'placedAt' => (string) $row['placed_at'], 'items' => array_map(static fn (array $line): array => ['name' => (string) $line['product_name'], 'unitPrice' => (string) $line['unit_price'], 'quantity' => (int) $line['quantity'], 'digital' => (bool) $line['is_digital']], $lines->fetchAll())];
    }

private static function orderPurchases(int $memberId, int $orderId): array
    {
        $query = Connection::pdo()->prepare('SELECT public_id, kind, label, amount, currency, occurred_on FROM purchases WHERE order_id = :order AND member_id = :member ORDER BY id');
        $query->execute(['order' => $orderId, 'member' => $memberId]);
        return array_map(static fn (array $row): array => ['id' => (string) $row['public_id'], 'kind' => (string) $row['kind'], 'label' => (string) $row['label'], 'amount' => (string) $row['amount'], 'currency' => (string) $row['currency'], 'occurredOn' => (string) $row['occurred_on']], $query->fetchAll());
    }

private static function findOrderByKey(PDO $pdo, int $memberId, string $key): ?int
    {
        $query = $pdo->prepare("SELECT id FROM orders WHERE member_id = :member AND provider = 'manual' AND provider_ref = :ref LIMIT 1");
        $query->execute(['member' => $memberId, 'ref' => $key]);
        $id = $query->fetchColumn();
        return $id === false ? null : (int) $id;
    }

}
