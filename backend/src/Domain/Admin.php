<?php

declare(strict_types=1);

namespace App\Domain;

use App\Auth\Sessions;
use App\Db\Connection;
use App\Support\Ulid;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;
use Throwable;

final class Admin
{
    public static function members(?string $status, string $search, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if ($status !== null) {
            $where[] = 'm.status = :status';
            $params['status'] = $status;
        }
        if ($search !== '') {
            $where[] = '(m.display_name LIKE :name OR m.username LIKE :username OR m.country LIKE :country)';
            $like = '%' . $search . '%';
            $params += ['name' => $like, 'username' => $like, 'country' => $like];
        }
        $filter = $where === [] ? '1=1' : implode(' AND ', $where);
        $count = Connection::pdo()->prepare('SELECT COUNT(*) FROM members m WHERE ' . $filter);
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        $query = Connection::pdo()->prepare(
            'SELECT m.id, m.public_id, m.display_name, m.username, m.gender, m.bio, m.country, m.role, m.status, '
            . 'm.hue, m.joined_at, m.is_official, m.cover_url, '
            . '(SELECT GROUP_CONCAT(b.code ORDER BY b.sort_order, b.code SEPARATOR ",") FROM member_badges mb '
            . 'INNER JOIN badges b ON b.id = mb.badge_id WHERE mb.member_id = m.id) AS badge_codes, '
            . '(SELECT COUNT(*) FROM posts p WHERE p.author_id = m.id AND p.status = "published") AS posts_count '
            . 'FROM members m WHERE ' . $filter . ' ORDER BY m.is_official DESC, m.display_name, m.id '
            . 'LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        return ['members' => array_map(self::memberDto(...), $query->fetchAll()), 'total' => $total];
    }

    public static function badges(): array
    {
        $query = Connection::pdo()->query('SELECT code FROM badges ORDER BY sort_order, code');
        return array_map('strval', $query->fetchAll(PDO::FETCH_COLUMN));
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
            if ($memberId === $actorId) {
                $pdo->rollBack();
                return 'cannot_modify_self';
            }
            if ($member['public_id'] === 'ellene' || $member['role'] === 'ellene') {
                $pdo->rollBack();
                return 'cannot_modify_ellene';
            }
            if ($member['role'] === 'admin' && $actorRole !== 'admin') {
                $pdo->rollBack();
                return 'staff_member_protected';
            }
            if (array_key_exists('role', $changes)) {
                if ($actorRole !== 'admin') {
                    $pdo->rollBack();
                    return 'role_change_forbidden';
                }
                if ($changes['role'] === 'premium') {
                    $pdo->rollBack();
                    return 'premium_role_managed';
                }
                if ($changes['role'] === 'member') {
                    $activeSubscription = $pdo->prepare("SELECT 1 FROM subscriptions WHERE member_id = :member AND status IN ('active', 'past_due') AND current_period_end > UTC_TIMESTAMP() LIMIT 1");
                    $activeSubscription->execute(['member' => $memberId]);
                    if ($activeSubscription->fetchColumn() !== false) {
                        $pdo->rollBack();
                        return 'subscription_role_managed';
                    }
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

            if (array_key_exists('badges', $changes)) {
                $codes = array_values(array_unique($changes['badges']));
                $badgeIds = [];
                if ($codes !== []) {
                    $placeholders = implode(',', array_fill(0, count($codes), '?'));
                    $lookup = $pdo->prepare('SELECT id, code FROM badges WHERE code IN (' . $placeholders . ')');
                    $lookup->execute($codes);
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
                $action = $newStatus === 'suspended' && $member['status'] !== 'suspended'
                    ? 'member.suspend'
                    : ($newStatus === 'removed' && $member['status'] !== 'removed' ? 'member.remove' : 'member.update');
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

    public static function moderationQueue(string $status, int $page, int $perPage): array
    {
        $count = Connection::pdo()->prepare('SELECT COUNT(*) FROM posts WHERE status = :status');
        $count->execute(['status' => $status]);
        $query = Connection::pdo()->prepare(
            'SELECT p.id, p.public_id, p.category, p.body, p.created_at, p.status, p.reactions_count, p.comments_count, '
            . 'author.public_id AS author_public_id, media.public_id AS media_public_id '
            . 'FROM posts p INNER JOIN members author ON author.id = p.author_id '
            . 'LEFT JOIN media_assets media ON media.id = p.media_id WHERE p.status = :status '
            . 'ORDER BY p.created_at DESC, p.id DESC LIMIT :limit OFFSET :offset',
        );
        $query->bindValue(':status', $status, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $posts = array_map(static fn (array $row): array => self::postDto($row), $query->fetchAll());
        return ['posts' => $posts, 'total' => (int) $count->fetchColumn()];
    }

    public static function moderatePost(string $publicId, int $actorId, string $ip, string $action, ?string $reason): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT id, status FROM posts WHERE public_id = :id FOR UPDATE');
            $select->execute(['id' => $publicId]);
            $post = $select->fetch();
            if (!is_array($post)) {
                $pdo->rollBack();
                return 'not_found';
            }
            $postId = (int) $post['id'];
            if ($action === 'approve') {
                $update = $pdo->prepare("UPDATE posts SET status = 'published', removed_at = NULL, removed_by = NULL WHERE id = :id");
                $auditAction = 'post.approve';
            } else {
                $update = $pdo->prepare("UPDATE posts SET status = 'removed', removed_at = UTC_TIMESTAMP(), removed_by = :actor WHERE id = :id");
                $update->bindValue(':actor', $actorId, PDO::PARAM_INT);
                $auditAction = 'post.remove';
            }
            if ($action === 'approve') $update->bindValue(':id', $postId, PDO::PARAM_INT);
            else $update->bindValue(':id', $postId, PDO::PARAM_INT);
            $update->execute();
            self::audit($pdo, $actorId, $auditAction, 'post', $postId, ['reason' => $reason, 'previousStatus' => $post['status']], $ip);
            $pdo->commit();
            $lookup = $pdo->prepare(
                'SELECT p.id, p.public_id, p.category, p.body, p.created_at, p.status, p.reactions_count, p.comments_count, '
                . 'author.public_id AS author_public_id, media.public_id AS media_public_id FROM posts p '
                . 'INNER JOIN members author ON author.id = p.author_id LEFT JOIN media_assets media ON media.id = p.media_id WHERE p.id = :id',
            );
            $lookup->execute(['id' => $postId]);
            $row = $lookup->fetch();
            return is_array($row) ? self::postDto($row) : 'not_found';
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function createInvitation(int $actorId, ?int $maxUses, ?string $expiresAt, string $ip, ?string $providedCode = null): array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $code = $providedCode === null ? self::uniqueInvitationCode($pdo) : strtoupper($providedCode);
            $exists = $pdo->prepare('SELECT 1 FROM invitations WHERE code = :code LIMIT 1');
            $exists->execute(['code' => $code]);
            if ($exists->fetchColumn() !== false) throw new RuntimeException('invitation_code_taken');
            $insert = $pdo->prepare('INSERT INTO invitations (code, created_by, max_uses, expires_at) VALUES (:code, :actor, :max_uses, :expires_at)');
            $insert->execute(['code' => $code, 'actor' => $actorId, 'max_uses' => $maxUses, 'expires_at' => $expiresAt]);
            $id = (int) $pdo->lastInsertId();
            self::audit($pdo, $actorId, 'invitation.create', 'invitation', $id, ['maxUses' => $maxUses, 'expiresAt' => $expiresAt], $ip);
            $pdo->commit();
            return self::invitationById($id);
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function invitations(int $page, int $perPage): array
    {
        $pdo = Connection::pdo();
        $count = (int) $pdo->query('SELECT COUNT(*) FROM invitations')->fetchColumn();
        $query = $pdo->prepare('SELECT id FROM invitations ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset');
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        return ['invitations' => array_map(static fn (array $row): array => self::invitationById((int) $row['id']), $query->fetchAll()), 'total' => $count];
    }

    public static function revokeInvitation(int $id, int $actorId, string $ip): bool
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT id, revoked_at FROM invitations WHERE id = :id FOR UPDATE');
            $select->execute(['id' => $id]);
            $row = $select->fetch();
            if (!is_array($row)) {
                $pdo->rollBack();
                return false;
            }
            if ($row['revoked_at'] === null) {
                $update = $pdo->prepare('UPDATE invitations SET revoked_at = UTC_TIMESTAMP() WHERE id = :id');
                $update->execute(['id' => $id]);
                self::audit($pdo, $actorId, 'invitation.revoke', 'invitation', $id, [], $ip);
            }
            $pdo->commit();
            return true;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function auditLog(int $page, int $perPage, array $filters = []): array
    {
        $where = [];
        $params = [];
        if (($filters['actor'] ?? '') !== '') {
            $where[] = 'actor.public_id LIKE :actor';
            $params['actor'] = '%' . $filters['actor'] . '%';
        }
        if (($filters['action'] ?? '') !== '') {
            $where[] = 'a.action LIKE :action';
            $params['action'] = '%' . $filters['action'] . '%';
        }
        if (($filters['targetType'] ?? '') !== '') {
            $where[] = 'a.target_type = :target_type';
            $params['target_type'] = $filters['targetType'];
        }
        if (($filters['from'] ?? '') !== '') {
            $where[] = 'a.created_at >= :date_from';
            $params['date_from'] = $filters['from'] . ' 00:00:00';
        }
        if (($filters['to'] ?? '') !== '') {
            $where[] = 'a.created_at < DATE_ADD(:date_to, INTERVAL 1 DAY)';
            $params['date_to'] = $filters['to'] . ' 00:00:00';
        }
        $condition = $where === [] ? '1=1' : implode(' AND ', $where);
        $pdo = Connection::pdo();
        $count = $pdo->prepare(
            'SELECT COUNT(*) FROM audit_log a LEFT JOIN members actor ON actor.id = a.actor_id WHERE ' . $condition,
        );
        $count->execute($params);
        $query = $pdo->prepare(
            'SELECT a.action, a.target_type, a.target_id, a.created_at, actor.public_id AS actor_id '
            . 'FROM audit_log a LEFT JOIN members actor ON actor.id = a.actor_id WHERE ' . $condition
            . ' ORDER BY a.created_at DESC, a.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $entries = array_map(static fn (array $row): array => [
            'action' => (string) $row['action'],
            'targetType' => (string) $row['target_type'],
            'targetId' => $row['target_id'] === null ? null : (int) $row['target_id'],
            'actorId' => $row['actor_id'] === null ? null : (string) $row['actor_id'],
            'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime((string) $row['created_at'] . ' UTC')),
        ], $query->fetchAll());
        return ['entries' => $entries, 'total' => (int) $count->fetchColumn()];
    }

    private static function memberDto(array $row): array
    {
        $badges = $row['badge_codes'] ?? null;
        $cover = (string) ($row['cover_url'] ?? '');
        return ['id' => (string) $row['public_id'], 'displayName' => (string) $row['display_name'], 'username' => (string) $row['username'], 'gender' => $row['gender'] === null ? null : (string) $row['gender'], 'bio' => (string) $row['bio'], 'country' => (string) $row['country'], 'joinedAt' => (string) $row['joined_at'], 'role' => (string) $row['role'], 'status' => (string) $row['status'], 'badges' => is_string($badges) && $badges !== '' ? explode(',', $badges) : [], 'cover' => str_starts_with($cover, '/api/v1/media/') ? $cover : '/demo/temple-hero.jpg', 'hue' => (int) $row['hue'], 'postsCount' => (int) $row['posts_count'], 'official' => (bool) $row['is_official']];
    }

    private static function memberById(int $id): array
    {
        $query = Connection::pdo()->prepare(
            'SELECT m.id, m.public_id, m.display_name, m.username, m.gender, m.bio, m.country, m.role, m.status, '
            . 'm.hue, m.joined_at, m.is_official, m.cover_url, '
            . '(SELECT GROUP_CONCAT(b.code ORDER BY b.sort_order, b.code SEPARATOR ",") FROM member_badges mb '
            . 'INNER JOIN badges b ON b.id = mb.badge_id WHERE mb.member_id = m.id) AS badge_codes, '
            . '(SELECT COUNT(*) FROM posts p WHERE p.author_id = m.id AND p.status = "published") AS posts_count '
            . 'FROM members m WHERE m.id = :id',
        );
        $query->execute(['id' => $id]);
        return self::memberDto($query->fetch());
    }

    private static function postDto(array $row): array
    {
        return ['id' => (string) $row['public_id'], 'authorId' => (string) $row['author_public_id'], 'text' => (string) $row['body'], 'image' => $row['media_public_id'] === null ? null : '/api/v1/media/' . $row['media_public_id'], 'category' => (string) $row['category'], 'createdAt' => gmdate('Y-m-d\TH:i:s\Z', strtotime((string) $row['created_at'] . ' UTC')), 'reactions' => (int) $row['reactions_count'], 'reacted' => false, 'comments' => [], 'commentsCount' => (int) $row['comments_count'], 'status' => (string) $row['status']];
    }

    private static function invitationById(int $id): array
    {
        $query = Connection::pdo()->prepare('SELECT id, code, max_uses, uses_count, expires_at, revoked_at, created_at FROM invitations WHERE id = :id');
        $query->execute(['id' => $id]);
        $row = $query->fetch();
        return ['id' => (int) $row['id'], 'code' => (string) $row['code'], 'maxUses' => $row['max_uses'] === null ? null : (int) $row['max_uses'], 'usesCount' => (int) $row['uses_count'], 'remainingUses' => $row['max_uses'] === null ? null : max(0, (int) $row['max_uses'] - (int) $row['uses_count']), 'expiresAt' => $row['expires_at'] === null ? null : str_replace(' ', 'T', (string) $row['expires_at']) . 'Z', 'revokedAt' => $row['revoked_at'] === null ? null : str_replace(' ', 'T', (string) $row['revoked_at']) . 'Z', 'createdAt' => str_replace(' ', 'T', (string) $row['created_at']) . 'Z'];
    }

    private static function uniqueInvitationCode(PDO $pdo): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $lookup = $pdo->prepare('SELECT 1 FROM invitations WHERE code = :code LIMIT 1');
        for ($attempt = 0; $attempt < 20; $attempt++) {
            $bytes = random_bytes(8);
            $parts = '';
            for ($i = 0; $i < 8; $i++) $parts .= $alphabet[ord($bytes[$i]) % strlen($alphabet)];
            $code = substr($parts, 0, 4) . '-' . substr($parts, 4);
            $lookup->execute(['code' => $code]);
            if ($lookup->fetchColumn() === false) return $code;
        }
        throw new RuntimeException('invitation_code_unavailable');
    }

    private static function audit(PDO $pdo, int $actorId, string $action, string $type, int $targetId, array $payload, string $ip): void
    {
        $statement = $pdo->prepare('INSERT INTO audit_log (actor_id, action, target_type, target_id, payload, ip_address) VALUES (:actor, :action, :type, :target, :payload, :ip)');
        $statement->bindValue(':actor', $actorId, PDO::PARAM_INT);
        $statement->bindValue(':action', $action, PDO::PARAM_STR);
        $statement->bindValue(':type', $type, PDO::PARAM_STR);
        $statement->bindValue(':target', $targetId, PDO::PARAM_INT);
        $statement->bindValue(':payload', json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), PDO::PARAM_STR);
        $packed = @inet_pton($ip);
        $statement->bindValue(':ip', $packed === false ? null : $packed, $packed === false ? PDO::PARAM_NULL : PDO::PARAM_LOB);
        $statement->execute();
    }

}
