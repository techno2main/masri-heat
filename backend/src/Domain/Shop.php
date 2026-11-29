<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

final class Shop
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

    public static function checkout(int $memberId, string $idempotencyKey): array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            // Lock the member row so simultaneous first checkouts serialize even before a cart exists.
            $member = $pdo->prepare('SELECT id FROM members WHERE id = :id FOR UPDATE');
            $member->execute(['id' => $memberId]);
            $member->fetchColumn();
            $existing = self::findOrderByKey($pdo, $memberId, $idempotencyKey);
            if ($existing !== null) {
                $pdo->commit();
                return ['order' => self::order($memberId, $existing), 'purchases' => self::orderPurchases($memberId, $existing)];
            }
            $cartId = self::cartId($memberId, false);
            if ($cartId === null) {
                throw new RuntimeException('cart_empty');
            }
            $itemsQuery = $pdo->prepare(
                'SELECT ci.quantity, p.id AS product_id, p.public_id, p.name, p.price, p.currency, p.is_digital, p.stock_quantity '
                . 'FROM cart_items ci INNER JOIN products p ON p.id = ci.product_id '
                . "WHERE ci.cart_id = :cart AND p.status = 'active' FOR UPDATE",
            );
            $itemsQuery->execute(['cart' => $cartId]);
            $items = $itemsQuery->fetchAll();
            if ($items === []) {
                throw new RuntimeException('cart_empty');
            }
            $currency = (string) $items[0]['currency'];
            $totalCents = 0;
            foreach ($items as $item) {
                if ($item['currency'] !== $currency) {
                    throw new RuntimeException('mixed_currency');
                }
                $quantity = (int) $item['quantity'];
                if (!(bool) $item['is_digital'] && $item['stock_quantity'] !== null && (int) $item['stock_quantity'] < $quantity) {
                    throw new RuntimeException('out_of_stock');
                }
                $totalCents += self::toCents((string) $item['price']) * $quantity;
            }
            $now = gmdate('Y-m-d H:i:s');
            $amount = self::fromCents($totalCents);
            $insertOrder = $pdo->prepare(
                "INSERT INTO orders (public_id, member_id, status, subtotal, total, currency, placed_at, paid_at, provider, provider_ref) VALUES (:public_id, :member, 'paid', :subtotal, :total, :currency, :placed_at, :paid_at, 'manual', :ref)",
            );
            $insertOrder->execute(['public_id' => Ulid::generate(), 'member' => $memberId, 'subtotal' => $amount, 'total' => $amount, 'currency' => $currency, 'placed_at' => $now, 'paid_at' => $now, 'ref' => $idempotencyKey]);
            $orderId = (int) $pdo->lastInsertId();
            $insertLine = $pdo->prepare('INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, is_digital) VALUES (:order, :product, :name, :price, :quantity, :digital)');
            $purchase = $pdo->prepare("INSERT INTO purchases (public_id, member_id, kind, label, amount, currency, occurred_on, order_id) VALUES (:public_id, :member, 'order', :label, :amount, :currency, UTC_DATE(), :order)");
            $stock = $pdo->prepare('UPDATE products SET stock_quantity = stock_quantity - :quantity WHERE id = :id AND stock_quantity IS NOT NULL');
            foreach ($items as $item) {
                $quantity = (int) $item['quantity'];
                $lineTotal = self::multiplyMoney((string) $item['price'], $quantity);
                $insertLine->execute(['order' => $orderId, 'product' => (int) $item['product_id'], 'name' => (string) $item['name'], 'price' => (string) $item['price'], 'quantity' => $quantity, 'digital' => (int) $item['is_digital']]);
                $purchase->execute(['public_id' => Ulid::generate(), 'member' => $memberId, 'label' => (string) $item['name'], 'amount' => $lineTotal, 'currency' => $currency, 'order' => $orderId]);
                if (!(bool) $item['is_digital'] && $item['stock_quantity'] !== null) {
                    $stock->execute(['quantity' => $quantity, 'id' => (int) $item['product_id']]);
                    if ($stock->rowCount() !== 1) {
                        throw new RuntimeException('out_of_stock');
                    }
                }
            }
            $payment = $pdo->prepare("INSERT INTO payments (order_id, provider, provider_ref, amount, currency, status, paid_at) VALUES (:order, 'manual', :ref, :amount, :currency, 'succeeded', :now)");
            $payment->execute(['order' => $orderId, 'ref' => $idempotencyKey, 'amount' => $amount, 'currency' => $currency, 'now' => $now]);
            $clear = $pdo->prepare('DELETE FROM cart_items WHERE cart_id = :cart');
            $clear->execute(['cart' => $cartId]);
            $pdo->commit();
            $order = self::order($memberId, $orderId);
            return ['order' => $order, 'purchases' => self::orderPurchases($memberId, $orderId)];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
    }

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

    private static function productSelect(): string
    {
        return 'SELECT p.public_id, p.name, p.category, p.is_digital, p.price, p.currency, p.description, p.is_featured, p.stock_quantity, m.public_id AS media_id FROM products p LEFT JOIN media_assets m ON m.id = p.media_id';
    }

    private static function productDto(array $row): array
    {
        return ['id' => (string) $row['public_id'], 'name' => (string) $row['name'], 'category' => (string) $row['category'], 'digital' => (bool) $row['is_digital'], 'price' => (string) $row['price'], 'currency' => (string) $row['currency'], 'image' => $row['media_id'] === null ? null : '/api/v1/media/' . $row['media_id'], 'description' => (string) $row['description'], 'featured' => (bool) $row['is_featured'], 'stockQuantity' => $row['stock_quantity'] === null ? null : (int) $row['stock_quantity']];
    }

    private static function toCents(string $amount): int
    {
        [$whole, $fraction] = array_pad(explode('.', $amount, 2), 2, '0');
        return ((int) $whole * 100) + (int) str_pad(substr($fraction, 0, 2), 2, '0');
    }

    private static function fromCents(int $cents): string { return sprintf('%d.%02d', intdiv($cents, 100), $cents % 100); }
    private static function multiplyMoney(string $amount, int $quantity): string { return self::fromCents(self::toCents($amount) * $quantity); }
}
