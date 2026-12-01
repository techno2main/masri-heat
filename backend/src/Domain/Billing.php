<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

final class Billing
{
    public static function plans(): array
    {
        $query = Connection::pdo()->query('SELECT code, name, amount, currency, billing_interval FROM subscription_plans WHERE is_active = 1 ORDER BY amount');
        return array_map(static fn (array $row): array => ['code' => (string) $row['code'], 'name' => (string) $row['name'], 'amount' => (string) $row['amount'], 'currency' => (string) $row['currency'], 'interval' => (string) $row['billing_interval']], $query->fetchAll());
    }

    public static function subscribe(int $memberId, string $planCode): array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $member = $pdo->prepare('SELECT role FROM members WHERE id = :id FOR UPDATE');
            $member->execute(['id' => $memberId]);
            $role = $member->fetchColumn();
            if ($role === false) throw new RuntimeException('member_not_found');

            $expire = $pdo->prepare("UPDATE subscriptions SET status = 'expired' WHERE member_id = :member AND status IN ('active','past_due') AND current_period_end <= UTC_TIMESTAMP()");
            $expire->execute(['member' => $memberId]);
            $active = $pdo->prepare("SELECT id FROM subscriptions WHERE member_id = :member AND status IN ('active','past_due') AND current_period_end > UTC_TIMESTAMP() LIMIT 1");
            $active->execute(['member' => $memberId]);
            if ($active->fetchColumn() !== false) throw new RuntimeException('already_subscribed');

            $planQuery = $pdo->prepare('SELECT id, code, name, amount, currency, billing_interval FROM subscription_plans WHERE code = :code AND is_active = 1 LIMIT 1');
            $planQuery->execute(['code' => $planCode]);
            $plan = $planQuery->fetch();
            if (!is_array($plan)) throw new RuntimeException('plan_not_found');

            $start = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
            $end = $start->modify($plan['billing_interval'] === 'year' ? '+1 year' : '+1 month');
            $publicId = Ulid::generate();
            $insert = $pdo->prepare("INSERT INTO subscriptions (public_id, member_id, plan_id, amount_at_start, currency_at_start, status, started_at, current_period_end, provider) VALUES (:public_id, :member, :plan, :amount, :currency, 'active', :started, :period_end, 'manual')");
            $insert->execute(['public_id' => $publicId, 'member' => $memberId, 'plan' => (int) $plan['id'], 'amount' => (string) $plan['amount'], 'currency' => (string) $plan['currency'], 'started' => $start->format('Y-m-d H:i:s'), 'period_end' => $end->format('Y-m-d H:i:s')]);
            $subscriptionId = (int) $pdo->lastInsertId();
            $now = $start->format('Y-m-d H:i:s');
            $payment = $pdo->prepare("INSERT INTO payments (subscription_id, provider, provider_ref, amount, currency, status, paid_at) VALUES (:subscription, 'manual', :ref, :amount, :currency, 'succeeded', :paid_at)");
            $payment->execute(['subscription' => $subscriptionId, 'ref' => $publicId, 'amount' => (string) $plan['amount'], 'currency' => (string) $plan['currency'], 'paid_at' => $now]);
            $purchase = $pdo->prepare("INSERT INTO purchases (public_id, member_id, kind, label, amount, currency, occurred_on, subscription_id) VALUES (:public_id, :member, 'subscription', :label, :amount, :currency, UTC_DATE(), :subscription)");
            $purchase->execute(['public_id' => Ulid::generate(), 'member' => $memberId, 'label' => (string) $plan['name'], 'amount' => (string) $plan['amount'], 'currency' => (string) $plan['currency'], 'subscription' => $subscriptionId]);
            self::syncRole($memberId, $pdo);
            $pdo->commit();
            return self::current($memberId) ?? [];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function cancel(int $memberId): ?array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $lock = $pdo->prepare('SELECT id FROM members WHERE id = :id FOR UPDATE');
            $lock->execute(['id' => $memberId]);
            $lock->fetchColumn();
            $query = $pdo->prepare("SELECT id FROM subscriptions WHERE member_id = :member AND status IN ('active','past_due') AND current_period_end > UTC_TIMESTAMP() ORDER BY current_period_end DESC LIMIT 1 FOR UPDATE");
            $query->execute(['member' => $memberId]);
            $id = $query->fetchColumn();
            if ($id === false) {
                self::syncRole($memberId, $pdo);
                $pdo->commit();
                return null;
            }
            $update = $pdo->prepare('UPDATE subscriptions SET cancel_at_period_end = 1, cancelled_at = COALESCE(cancelled_at, UTC_TIMESTAMP()) WHERE id = :id');
            $update->execute(['id' => (int) $id]);
            self::syncRole($memberId, $pdo);
            $pdo->commit();
            return self::current($memberId);
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function current(int $memberId): ?array
    {
        $query = Connection::pdo()->prepare(
            'SELECT s.public_id, s.status, s.started_at, s.current_period_end, s.cancel_at_period_end, s.amount_at_start, s.currency_at_start, p.code AS plan_code, p.name AS plan_name '
            . 'FROM subscriptions s INNER JOIN subscription_plans p ON p.id = s.plan_id WHERE s.member_id = :member '
            . "AND s.status IN ('active','past_due') AND s.current_period_end > UTC_TIMESTAMP() ORDER BY s.current_period_end DESC LIMIT 1",
        );
        $query->execute(['member' => $memberId]);
        $row = $query->fetch();
        if (!is_array($row)) return null;
        return ['id' => (string) $row['public_id'], 'status' => (string) $row['status'], 'plan' => ['code' => (string) $row['plan_code'], 'name' => (string) $row['plan_name'], 'amount' => (string) $row['amount_at_start'], 'currency' => (string) $row['currency_at_start']], 'startedAt' => (string) $row['started_at'], 'currentPeriodEnd' => (string) $row['current_period_end'], 'cancelAtPeriodEnd' => (bool) $row['cancel_at_period_end']];
    }

    public static function syncRole(int $memberId, ?PDO $pdo = null): void
    {
        $pdo ??= Connection::pdo();
        $member = $pdo->prepare('SELECT role FROM members WHERE id = :id');
        $member->execute(['id' => $memberId]);
        $role = $member->fetchColumn();
        if (!is_string($role) || in_array($role, ['admin', 'ellene'], true)) return;

        $active = $pdo->prepare("SELECT 1 FROM subscriptions WHERE member_id = :member AND status IN ('active','past_due') AND current_period_end > UTC_TIMESTAMP() LIMIT 1");
        $active->execute(['member' => $memberId]);
        $hasActiveSubscription = $active->fetchColumn() !== false;
        $override = $pdo->prepare('SELECT 1 FROM member_premium_overrides WHERE member_id = :member LIMIT 1');
        $override->execute(['member' => $memberId]);
        $hasArtistOverride = $override->fetchColumn() !== false;
        if (($hasActiveSubscription || $hasArtistOverride) && $role !== 'premium') {
            $update = $pdo->prepare("UPDATE members SET role = 'premium' WHERE id = :id AND role NOT IN ('admin','ellene')");
            $update->execute(['id' => $memberId]);
            return;
        }
        if (!$hasArtistOverride && !$hasActiveSubscription && $role === 'premium') {
            // Preserve manually granted demo premium roles that have never had a subscription.
            $history = $pdo->prepare('SELECT 1 FROM subscriptions WHERE member_id = :member LIMIT 1');
            $history->execute(['member' => $memberId]);
            if ($history->fetchColumn() !== false) {
                $update = $pdo->prepare("UPDATE members SET role = 'member' WHERE id = :id AND role = 'premium'");
                $update->execute(['id' => $memberId]);
            }
        }
    }

    public static function purchases(int $memberId, int $page, int $perPage): array
    {
        $query = Connection::pdo()->prepare('SELECT public_id, kind, label, amount, currency, occurred_on FROM purchases WHERE member_id = :member ORDER BY occurred_on DESC, id DESC LIMIT :limit OFFSET :offset');
        $query->bindValue(':member', $memberId, PDO::PARAM_INT);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        return array_map(static fn (array $row): array => ['id' => (string) $row['public_id'], 'kind' => (string) $row['kind'], 'label' => (string) $row['label'], 'amount' => (string) $row['amount'], 'currency' => (string) $row['currency'], 'occurredOn' => (string) $row['occurred_on']], $query->fetchAll());
    }
}
