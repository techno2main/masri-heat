<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;

final class AdminShop
{
    private const CATEGORIES = ['apparel', 'jewelry', 'music', 'digital'];
    private const STATES = ['draft', 'active', 'archived'];

    public static function products(int $page, int $perPage, ?string $status, ?string $category, string $search): array
    {
        $where = ['1=1'];
        $params = [];
        if ($status !== null) { $where[] = 'p.status = :status'; $params['status'] = $status; }
        if ($category !== null) { $where[] = 'p.category = :category'; $params['category'] = $category; }
        if ($search !== '') { $where[] = '(p.name LIKE :search OR p.slug LIKE :search)'; $params['search'] = '%' . $search . '%'; }
        $pdo = Connection::pdo();
        $count = $pdo->prepare('SELECT COUNT(*) FROM products p WHERE ' . implode(' AND ', $where));
        $count->execute($params);
        $query = $pdo->prepare(self::productSelect() . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY p.updated_at DESC, p.id DESC LIMIT :limit OFFSET :offset');
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        return ['items' => array_map(self::productDto(...), $query->fetchAll()), 'total' => (int) $count->fetchColumn()];
    }

    public static function saveProduct(int $actorId, ?string $publicId, array $data): array
    {
        $pdo = Connection::pdo();
        $existing = null;
        if ($publicId !== null) {
            $find = $pdo->prepare('SELECT id FROM products WHERE public_id = :id LIMIT 1');
            $find->execute(['id' => $publicId]);
            $existing = $find->fetchColumn();
            if ($existing === false) throw new RuntimeException('product_not_found');
        }
        $slug = strtolower($data['slug']);
        $duplicate = $pdo->prepare('SELECT 1 FROM products WHERE slug = :slug AND (:exclude_id IS NULL OR public_id <> :compare_id) LIMIT 1');
        $duplicate->execute(['slug' => $slug, 'exclude_id' => $publicId, 'compare_id' => $publicId]);
        if ($duplicate->fetchColumn() !== false) throw new RuntimeException('product_slug_taken');
        $mediaId = null;
        if ($data['mediaId'] !== null) {
            $media = $pdo->prepare("SELECT id FROM media_assets WHERE public_id = :id AND mime_type IN ('image/jpeg','image/webp') LIMIT 1");
            $media->execute(['id' => $data['mediaId']]);
            $mediaId = $media->fetchColumn();
            if ($mediaId === false) throw new RuntimeException('media_not_found');
        }
        if ($existing === null) {
            $query = $pdo->prepare('INSERT INTO products (public_id, slug, name, category, is_digital, price, currency, media_id, description, is_featured, stock_quantity, status) VALUES (:public_id, :slug, :name, :category, :digital, :price, :currency, :media, :description, :featured, :stock, :status)');
            $query->execute(self::productParams($data, $slug, $mediaId, Ulid::generate()));
            $id = (int) $pdo->lastInsertId();
            $action = 'product.create';
        } else {
            $query = $pdo->prepare('UPDATE products SET slug=:slug, name=:name, category=:category, is_digital=:digital, price=:price, currency=:currency, media_id=:media, description=:description, is_featured=:featured, stock_quantity=:stock, status=:status WHERE id=:id');
            $params = self::productParams($data, $slug, $mediaId, '');
            unset($params['public_id']);
            $params['id'] = (int) $existing;
            $query->execute($params);
            $id = (int) $existing;
            $action = 'product.update';
        }
        self::audit($pdo, $actorId, $action, 'product', $id);
        $result = $pdo->prepare(self::productSelect() . ' WHERE p.id = :id');
        $result->execute(['id' => $id]);
        return self::productDto($result->fetch());
    }

    public static function setProductStatus(int $actorId, string $publicId, string $status): array
    {
        if (!in_array($status, self::STATES, true)) throw new RuntimeException('validation_failed');
        $pdo = Connection::pdo();
        $query = $pdo->prepare('UPDATE products SET status = :status WHERE public_id = :id');
        $query->execute(['status' => $status, 'id' => $publicId]);
        if ($query->rowCount() === 0) {
            $check = $pdo->prepare('SELECT id FROM products WHERE public_id = :id');
            $check->execute(['id' => $publicId]);
            if ($check->fetchColumn() === false) throw new RuntimeException('product_not_found');
        }
        $id = $pdo->prepare('SELECT id FROM products WHERE public_id = :id');
        $id->execute(['id' => $publicId]);
        self::audit($pdo, $actorId, 'product.status', 'product', (int) $id->fetchColumn());
        $result = $pdo->prepare(self::productSelect() . ' WHERE p.public_id = :id');
        $result->execute(['id' => $publicId]);
        return self::productDto($result->fetch());
    }

    public static function orders(int $page, int $perPage, ?string $paymentStatus, ?string $fulfillmentStatus): array
    {
        $where = ['1=1']; $params = [];
        if ($paymentStatus !== null) { $where[] = 'o.status = :payment'; $params['payment'] = $paymentStatus; }
        if ($fulfillmentStatus !== null) { $where[] = 'o.fulfillment_status = :fulfillment'; $params['fulfillment'] = $fulfillmentStatus; }
        $pdo = Connection::pdo();
        $count = $pdo->prepare('SELECT COUNT(*) FROM orders o WHERE ' . implode(' AND ', $where)); $count->execute($params);
        $query = $pdo->prepare('SELECT o.public_id, o.status, o.fulfillment_status, o.total, o.currency, o.placed_at, m.display_name, m.username, EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.is_digital=0) AS has_physical FROM orders o INNER JOIN members m ON m.id=o.member_id WHERE ' . implode(' AND ', $where) . ' ORDER BY o.placed_at DESC, o.id DESC LIMIT :limit OFFSET :offset');
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT); $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT); $query->execute();
        $items = array_map(static fn (array $row): array => ['id'=>(string)$row['public_id'],'paymentStatus'=>(string)$row['status'],'fulfillmentStatus'=>(string)$row['fulfillment_status'],'total'=>(string)$row['total'],'currency'=>(string)$row['currency'],'placedAt'=>(string)$row['placed_at'],'member'=>['displayName'=>(string)$row['display_name'],'username'=>(string)$row['username']],'hasPhysical'=>(bool)$row['has_physical'],'items'=>self::orderItems($pdo, (string)$row['public_id'])], $query->fetchAll());
        return ['items'=>$items,'total'=>(int)$count->fetchColumn()];
    }

    public static function order(string $publicId): ?array
    {
        return self::ordersForUpdate($publicId);
    }

    public static function setFulfillment(int $actorId, string $publicId, string $next): array
    {
        $allowed = ['unfulfilled','processing','shipped','completed'];
        if (!in_array($next, $allowed, true)) throw new RuntimeException('validation_failed');
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare('SELECT o.id, o.status, o.fulfillment_status, EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.is_digital=0) AS has_physical FROM orders o WHERE o.public_id=:id FOR UPDATE');
            $query->execute(['id'=>$publicId]); $order = $query->fetch();
            if (!is_array($order)) throw new RuntimeException('order_not_found');
            if ($order['status'] !== 'paid') throw new RuntimeException('order_not_paid');
            $current = (string)$order['fulfillment_status'];
            $transitions = ['unfulfilled'=>['processing','completed'],'processing'=>['shipped','completed'],'shipped'=>['completed'],'completed'=>[]];
            if ($next !== $current && !in_array($next, $transitions[$current] ?? [], true)) throw new RuntimeException('fulfillment_transition_invalid');
            if ($next === 'shipped' && !(bool)$order['has_physical']) throw new RuntimeException('physical_item_required');
            if ($next !== $current) {
                $update = $pdo->prepare('UPDATE orders SET fulfillment_status=:status WHERE id=:id'); $update->execute(['status'=>$next,'id'=>(int)$order['id']]);
                self::audit($pdo, $actorId, 'order.fulfillment.update', 'order', (int)$order['id']);
            }
            $pdo->commit();
        } catch (\Throwable $error) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $error; }
        $result = self::ordersForUpdate($publicId);
        if ($result === null) throw new RuntimeException('order_not_found');
        return $result;
    }

    private static function productParams(array $d, string $slug, mixed $mediaId, string $publicId): array
    {
        return ['public_id'=>$publicId,'slug'=>$slug,'name'=>$d['name'],'category'=>$d['category'],'digital'=>(int)$d['digital'],'price'=>$d['price'],'currency'=>'USD','media'=>$mediaId,'description'=>$d['description'],'featured'=>(int)$d['featured'],'stock'=>$d['stockQuantity'],'status'=>$d['status']];
    }
    private static function productSelect(): string
    {
        return 'SELECT p.id,p.public_id,p.slug,p.name,p.category,p.is_digital,p.price,p.currency,p.description,p.is_featured,p.stock_quantity,p.status,m.public_id AS media_id FROM products p LEFT JOIN media_assets m ON m.id=p.media_id';
    }
    private static function productDto(array $r): array
    {
        return ['id'=>(string)$r['public_id'],'slug'=>(string)$r['slug'],'name'=>(string)$r['name'],'category'=>(string)$r['category'],'digital'=>(bool)$r['is_digital'],'price'=>(string)$r['price'],'currency'=>(string)$r['currency'],'image'=>$r['media_id']===null?null:'/api/v1/media/'.$r['media_id'],'mediaId'=>$r['media_id']===null?null:(string)$r['media_id'],'description'=>(string)$r['description'],'featured'=>(bool)$r['is_featured'],'stockQuantity'=>$r['stock_quantity']===null?null:(int)$r['stock_quantity'],'status'=>(string)$r['status']];
    }
    private static function orderItems(PDO $pdo, string $publicId): array
    {
        $q=$pdo->prepare('SELECT oi.product_name,oi.unit_price,oi.quantity,oi.is_digital FROM order_items oi INNER JOIN orders o ON o.id=oi.order_id WHERE o.public_id=:id ORDER BY oi.id');$q->execute(['id'=>$publicId]);
        return array_map(static fn(array $r):array=>['name'=>(string)$r['product_name'],'unitPrice'=>(string)$r['unit_price'],'quantity'=>(int)$r['quantity'],'digital'=>(bool)$r['is_digital']],$q->fetchAll());
    }
    private static function ordersForUpdate(string $publicId): ?array
    {
        $pdo=Connection::pdo();
        $q=$pdo->prepare('SELECT o.public_id,o.status,o.fulfillment_status,o.total,o.currency,o.placed_at,m.display_name,m.username,EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.is_digital=0) AS has_physical FROM orders o INNER JOIN members m ON m.id=o.member_id WHERE o.public_id=:id LIMIT 1');
        $q->execute(['id'=>$publicId]);$r=$q->fetch();if(!is_array($r))return null;
        return ['id'=>(string)$r['public_id'],'paymentStatus'=>(string)$r['status'],'fulfillmentStatus'=>(string)$r['fulfillment_status'],'total'=>(string)$r['total'],'currency'=>(string)$r['currency'],'placedAt'=>(string)$r['placed_at'],'member'=>['displayName'=>(string)$r['display_name'],'username'=>(string)$r['username']],'hasPhysical'=>(bool)$r['has_physical'],'items'=>self::orderItems($pdo,$publicId)];
    }
    private static function audit(PDO $pdo,int $actor,string $action,string $type,int $id):void
    {
        $q=$pdo->prepare('INSERT INTO audit_log(actor_id,action,target_type,target_id) VALUES(:actor,:action,:type,:id)');$q->execute(['actor'=>$actor,'action'=>$action,'type'=>$type,'id'=>$id]);
    }
}
