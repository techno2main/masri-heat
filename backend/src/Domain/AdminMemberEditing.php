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

trait AdminMemberEditing
{
public static function memberForAdmin(string $publicId): ?array
    {
        $query = Connection::pdo()->prepare(
            'SELECT m.id, m.public_id, m.display_name, m.username, m.gender, m.bio, m.country, m.role, m.status, '
            . 'm.hue, m.joined_at, m.is_official, m.avatar_url, m.cover_url, '
            . 'EXISTS(SELECT 1 FROM member_premium_overrides mpo WHERE mpo.member_id = m.id) AS premium_override, '
            . self::PREMIUM_DETAILS
            . '(SELECT GROUP_CONCAT(b.code ORDER BY b.sort_order, b.code SEPARATOR ",") FROM member_badges mb '
            . 'INNER JOIN badges b ON b.id = mb.badge_id WHERE mb.member_id = m.id) AS badge_codes, '
            . '(SELECT COUNT(*) FROM posts p WHERE p.author_id = m.id AND p.status = "published") AS posts_count '
            . 'FROM members m WHERE m.public_id = :public_id LIMIT 1',
        );
        $query->execute(['public_id' => $publicId]);
        $row = $query->fetch();
        return is_array($row) ? self::memberDto($row) : null;
    }

public static function updateMember(string $publicId, int $actorId, string $actorRole, string $ip, array $changes): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT id, public_id, role, status FROM members WHERE public_id = :public_id FOR UPDATE');
            $select->execute(['public_id' => $publicId]);
            $member = $select->fetch();
            if (!is_array($member)) {
                $pdo->rollBack();
                return 'not_found';
            }
            $memberId = (int) $member['id'];
            $isSelf = $memberId === $actorId;
            $isStaffTarget = in_array($member['role'], ['admin', 'ellene'], true) || $member['public_id'] === 'ellene';
            if ($isStaffTarget && (($actorRole !== 'admin' && !$isSelf) || array_diff(array_keys($changes), ['badges']) !== [])) {
                $pdo->rollBack();
                return 'staff_member_protected';
            }
            if ($isSelf && array_diff(array_keys($changes), ['badges']) !== []) {
                $pdo->rollBack();
                return 'cannot_modify_self';
            }
            $overrideQuery = $pdo->prepare('SELECT prior_role, granted_by FROM member_premium_overrides WHERE member_id = :member FOR UPDATE');
            $overrideQuery->execute(['member' => $memberId]);
            $premiumOverride = $overrideQuery->fetch();
            $hasPremiumOverride = is_array($premiumOverride);
            if (array_key_exists('role', $changes)) {
                if ($hasPremiumOverride) {
                    $pdo->rollBack();
                    return 'premium_override_managed';
                }
                if ($actorRole === 'ellene' && $changes['role'] !== 'admin') {
                    $pdo->rollBack();
                    return 'role_change_forbidden';
                }
                if (!in_array($actorRole, ['admin', 'ellene'], true)) {
                    $pdo->rollBack();
                    return 'role_change_forbidden';
                }
                if ($changes['role'] === 'member') {
                    if ($hasPremiumOverride) {
                        $pdo->rollBack();
                        return 'premium_override_managed';
                    }
                    $activeSubscription = $pdo->prepare("SELECT 1 FROM subscriptions WHERE member_id = :member AND status IN ('active', 'past_due') AND current_period_end > UTC_TIMESTAMP() LIMIT 1");
                    $activeSubscription->execute(['member' => $memberId]);
                    if ($activeSubscription->fetchColumn() !== false) {
                        $pdo->rollBack();
                        return 'subscription_role_managed';
                    }
                }
            }
            if (array_key_exists('premiumOverride', $changes)) {
                if ($actorRole !== 'ellene') {
                    $pdo->rollBack();
                    return 'premium_override_forbidden';
                }
                if (!in_array($member['role'], ['member', 'premium'], true)) {
                    $pdo->rollBack();
                    return 'premium_override_target_forbidden';
                }
                if ($changes['premiumOverride'] && ($changes['role'] ?? null) === 'admin') {
                    $pdo->rollBack();
                    return 'premium_override_target_forbidden';
                }
            }

            $auditChanges = [];
            $sets = [];
            $params = ['id' => $memberId];
            foreach (['status', 'role'] as $field) {
                if (array_key_exists($field, $changes) && $changes[$field] !== $member[$field]) {
                    $sets[] = $field . ' = :' . $field;
                    $params[$field] = $changes[$field];
                    $auditChanges[$field] = ['from' => $member[$field], 'to' => $changes[$field]];
                }
            }
            if ($sets !== []) {
                $update = $pdo->prepare('UPDATE members SET ' . implode(', ', $sets) . ' WHERE id = :id');
                $update->execute($params);
            }

            if (array_key_exists('premiumOverride', $changes) && (bool) $changes['premiumOverride'] !== $hasPremiumOverride) {
                if ($changes['premiumOverride']) {
                    $insertOverride = $pdo->prepare('INSERT INTO member_premium_overrides (member_id, prior_role, granted_by) VALUES (:member, :prior_role, :actor)');
                    $insertOverride->execute(['member' => $memberId, 'prior_role' => (string) $member['role'], 'actor' => $actorId]);
                    $pdo->prepare("UPDATE members SET role = 'premium' WHERE id = :member")->execute(['member' => $memberId]);
                    $auditChanges['premiumOverride'] = ['from' => false, 'to' => true];
                    if ($member['role'] !== 'premium') $auditChanges['role'] = ['from' => (string) $member['role'], 'to' => 'premium'];
                } else {
                    $priorRole = (string) $premiumOverride['prior_role'];
                    $pdo->prepare('DELETE FROM member_premium_overrides WHERE member_id = :member')->execute(['member' => $memberId]);
                    $pdo->prepare('UPDATE members SET role = :role WHERE id = :member')->execute(['role' => $priorRole, 'member' => $memberId]);
                    Billing::syncRole($memberId, $pdo);
                    $auditChanges['premiumOverride'] = ['from' => true, 'to' => false];
                    $currentRole = $pdo->prepare('SELECT role FROM members WHERE id = :member');
                    $currentRole->execute(['member' => $memberId]);
                    $auditChanges['role'] = ['from' => (string) $member['role'], 'to' => (string) $currentRole->fetchColumn()];
                }
            }

            if (array_key_exists('badges', $changes)) {
                $codes = array_values(array_unique($changes['badges']));
                $badgeIds = [];
                if ($codes !== []) {
                    $placeholders = implode(',', array_fill(0, count($codes), '?'));
                    $lookup = $pdo->prepare(
                        'SELECT b.id, b.code FROM badges b WHERE b.code IN (' . $placeholders . ') '
                        . 'AND (b.active = 1 OR EXISTS (SELECT 1 FROM member_badges mb WHERE mb.badge_id = b.id AND mb.member_id = ?))',
                    );
                    $lookup->execute([...$codes, $memberId]);
                    foreach ($lookup->fetchAll() as $badge) $badgeIds[(string) $badge['code']] = (int) $badge['id'];
                    if (count($badgeIds) !== count($codes)) {
                        throw new RuntimeException('invalid_badge');
                    }
                }
                $existing = $pdo->prepare('SELECT b.code FROM member_badges mb INNER JOIN badges b ON b.id = mb.badge_id WHERE mb.member_id = :member ORDER BY b.code');
                $existing->execute(['member' => $memberId]);
                $oldCodes = array_map('strval', $existing->fetchAll(PDO::FETCH_COLUMN));
                sort($oldCodes);
                sort($codes);
                if ($oldCodes !== $codes) {
                    $delete = $pdo->prepare('DELETE FROM member_badges WHERE member_id = :member');
                    $delete->execute(['member' => $memberId]);
                    $insert = $pdo->prepare('INSERT INTO member_badges (member_id, badge_id, granted_by) VALUES (:member, :badge, :actor)');
                    foreach ($codes as $code) $insert->execute(['member' => $memberId, 'badge' => $badgeIds[$code], 'actor' => $actorId]);
                    $auditChanges['badges'] = ['from' => $oldCodes, 'to' => $codes];
                }
            }

            if ($auditChanges !== []) {
                $newStatus = $changes['status'] ?? (string) $member['status'];
                $action = array_key_exists('premiumOverride', $auditChanges)
                    ? ($changes['premiumOverride'] ? 'member.premium_override_grant' : 'member.premium_override_revoke')
                    : ($newStatus === 'suspended' && $member['status'] !== 'suspended'
                    ? 'member.suspend'
                    : ($newStatus === 'removed' && $member['status'] !== 'removed' ? 'member.remove' : 'member.update'));
                self::audit($pdo, $actorId, $action, 'member', $memberId, $auditChanges, $ip);
            }
            if (isset($changes['status']) && $changes['status'] !== 'active') Sessions::revokeMember($memberId);
            $pdo->commit();
            return self::memberById($memberId);
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

}
