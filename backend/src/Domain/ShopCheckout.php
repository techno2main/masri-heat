<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

trait ShopCheckout
{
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

}
