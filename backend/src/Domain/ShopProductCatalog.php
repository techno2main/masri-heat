<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

trait ShopProductCatalog
{
public static function products(?string $category, ?bool $featured): array
    {
        $where = ["p.status = 'active'"];
        $params = [];
        if ($category !== null) {
            $where[] = 'p.category = :category';
            $params['category'] = $category;
        }
        if ($featured !== null) {
            $where[] = 'p.is_featured = :featured';
            $params['featured'] = (int) $featured;
        }
        $query = Connection::pdo()->prepare(self::productSelect() . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY p.is_featured DESC, p.name');
        $query->execute($params);
        return array_map(self::productDto(...), $query->fetchAll());
    }

public static function product(string $publicId): ?array
    {
        $query = Connection::pdo()->prepare(self::productSelect() . " WHERE p.public_id = :id AND p.status = 'active' LIMIT 1");
        $query->execute(['id' => $publicId]);
        $row = $query->fetch();
        return is_array($row) ? self::productDto($row) : null;
    }

private static function productSelect(): string
    {
        return 'SELECT p.public_id, p.name, p.category, p.is_digital, p.price, p.currency, p.description, p.is_featured, p.stock_quantity, m.public_id AS media_id FROM products p LEFT JOIN media_assets m ON m.id = p.media_id';
    }

private static function productDto(array $row): array
    {
        return ['id' => (string) $row['public_id'], 'name' => (string) $row['name'], 'category' => (string) $row['category'], 'digital' => (bool) $row['is_digital'], 'price' => (string) $row['price'], 'currency' => (string) $row['currency'], 'image' => $row['media_id'] === null ? null : '/api/v1/media/' . $row['media_id'], 'description' => (string) $row['description'], 'featured' => (bool) $row['is_featured'], 'stockQuantity' => $row['stock_quantity'] === null ? null : (int) $row['stock_quantity']];
    }

}
