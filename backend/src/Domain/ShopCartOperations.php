<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

trait ShopCartOperations
{
public static function cart(int $memberId): array
    {
        $cartId = self::cartId($memberId, false);
        if ($cartId === null) {
            return ['items' => [], 'total' => '0.00', 'currency' => 'USD'];
        }
        $query = Connection::pdo()->prepare(
            "SELECT p.public_id, p.name, p.category, p.is_digital, p.price, p.currency, p.description, p.is_featured, p.stock_quantity, m.public_id AS media_id, ci.quantity\n"
            . 'FROM cart_items ci INNER JOIN products p ON p.id = ci.product_id LEFT JOIN media_assets m ON m.id = p.media_id '
            . "WHERE ci.cart_id = :cart AND p.status = 'active' ORDER BY ci.added_at, ci.id",
        );
        $query->execute(['cart' => $cartId]);
        $items = [];
        $totalCents = 0;
        foreach ($query->fetchAll() as $row) {
            $product = self::productDto($row);
            $quantity = (int) $row['quantity'];
            $items[] = ['product' => $product, 'quantity' => $quantity, 'lineTotal' => self::multiplyMoney($product['price'], $quantity)];
            $totalCents += self::toCents($product['price']) * $quantity;
        }
        return ['items' => $items, 'total' => self::fromCents($totalCents), 'currency' => 'USD'];
    }

public static function setCartItem(int $memberId, string $productId, int $quantity): bool
    {
        $pdo = Connection::pdo();
        $product = $pdo->prepare("SELECT id FROM products WHERE public_id = :id AND status = 'active' LIMIT 1");
        $product->execute(['id' => $productId]);
        $productInternalId = $product->fetchColumn();
        if ($productInternalId === false) {
            return false;
        }
        $cartId = self::cartId($memberId, true);
        $statement = $pdo->prepare(
            'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (:cart, :product, :quantity) '
            . 'ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)',
        );
        $statement->execute(['cart' => $cartId, 'product' => (int) $productInternalId, 'quantity' => $quantity]);
        return true;
    }

public static function removeCartItem(int $memberId, string $productId): bool
    {
        $query = Connection::pdo()->prepare(
            'DELETE ci FROM cart_items ci INNER JOIN carts c ON c.id = ci.cart_id '
            . 'INNER JOIN products p ON p.id = ci.product_id WHERE c.member_id = :member AND p.public_id = :product',
        );
        $query->execute(['member' => $memberId, 'product' => $productId]);
        return $query->rowCount() > 0;
    }

public static function clearCart(int $memberId): void
    {
        $query = Connection::pdo()->prepare('DELETE ci FROM cart_items ci INNER JOIN carts c ON c.id = ci.cart_id WHERE c.member_id = :member');
        $query->execute(['member' => $memberId]);
    }

private static function cartId(int $memberId, bool $create): ?int
    {
        $query = Connection::pdo()->prepare('SELECT id FROM carts WHERE member_id = :member LIMIT 1');
        $query->execute(['member' => $memberId]);
        $id = $query->fetchColumn();
        if ($id !== false) return (int) $id;
        if (!$create) return null;
        $insert = Connection::pdo()->prepare('INSERT INTO carts (member_id) VALUES (:member)');
        $insert->execute(['member' => $memberId]);
        return (int) Connection::pdo()->lastInsertId();
    }

}
