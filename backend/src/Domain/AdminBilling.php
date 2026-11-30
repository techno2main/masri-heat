<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use PDO;
use RuntimeException;
use Throwable;

final class AdminBilling
{
    public static function plans(): array
    {
        $query = Connection::pdo()->query('SELECT id, code, name, amount, currency, billing_interval, is_active FROM subscription_plans ORDER BY amount, id');
        return array_map(self::dto(...), $query->fetchAll());
    }

    public static function updatePlan(int $actorId, string $code, string $amount, string $currency, string $interval, bool $isActive): array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $find = $pdo->prepare('SELECT id, amount, currency, billing_interval, is_active FROM subscription_plans WHERE code = :code LIMIT 1 FOR UPDATE');
            $find->execute(['code' => $code]);
            $before = $find->fetch();
            if (!is_array($before)) throw new RuntimeException('plan_not_found');

            $update = $pdo->prepare('UPDATE subscription_plans SET amount = :amount, currency = :currency, billing_interval = :interval, is_active = :active WHERE id = :id');
            $update->execute(['amount' => $amount, 'currency' => $currency, 'interval' => $interval, 'active' => (int) $isActive, 'id' => (int) $before['id']]);

            $payload = [
                'before' => ['amount' => (string) $before['amount'], 'currency' => (string) $before['currency'], 'interval' => (string) $before['billing_interval'], 'isActive' => (bool) $before['is_active']],
                'after' => ['amount' => $amount, 'currency' => $currency, 'interval' => $interval, 'isActive' => $isActive],
                'effect' => 'new_subscriptions_only',
            ];
            $audit = $pdo->prepare('INSERT INTO audit_log (actor_id, action, target_type, target_id, payload) VALUES (:actor, \'subscription_plan.update\', \'subscription_plan\', :target, :payload)');
            $audit->execute(['actor' => $actorId, 'target' => (int) $before['id'], 'payload' => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }

        foreach (self::plans() as $plan) if ($plan['code'] === $code) return $plan;
        throw new RuntimeException('plan_not_found');
    }

    private static function dto(array $row): array
    {
        return ['code' => (string) $row['code'], 'name' => (string) $row['name'], 'amount' => (string) $row['amount'], 'currency' => (string) $row['currency'], 'interval' => (string) $row['billing_interval'], 'isActive' => (bool) $row['is_active']];
    }
}
