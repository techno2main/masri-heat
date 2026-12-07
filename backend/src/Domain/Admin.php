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

final class Admin
{
    private const PREMIUM_DETAILS = '(SELECT MAX(s.current_period_end) FROM subscriptions s WHERE s.member_id=m.id AND s.status IN ("active","past_due") AND s.current_period_end > UTC_TIMESTAMP()) AS paid_until, '
        . '(m.role="premium" AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.member_id=m.id) '
        . 'AND COALESCE((SELECT o.prior_role FROM member_premium_overrides o WHERE o.member_id=m.id),m.role)="premium") AS legacy_premium, ';

    public static function createMember(string $name, string $email, string $country, int $actorId, string $ip): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $username = self::uniqueUsername($pdo, $name);
            $publicId = Ulid::generate();
            $temporaryPassword = bin2hex(random_bytes(32));
            $insert = $pdo->prepare(
                'INSERT INTO members (public_id, email, password_hash, display_name, username, country, joined_at) '
                . 'VALUES (:public_id, :email, :password_hash, :display_name, :username, :country, UTC_DATE())',
            );
            try {
                $insert->execute([
                    'public_id' => $publicId,
                    'email' => $email,
                    'password_hash' => Passwords::hash($temporaryPassword),
                    'display_name' => $name,
                    'username' => $username,
                    'country' => $country,
                ]);
            } catch (\PDOException $exception) {
                if ($exception->getCode() === '23000') {
                    $pdo->rollBack();
                    return 'email_taken';
                }
                throw $exception;
            }
            $memberId = (int) $pdo->lastInsertId();
            $token = bin2hex(random_bytes(32));
            $reset = $pdo->prepare(
                'INSERT INTO password_resets (member_id, token_hash, expires_at) '
                . 'VALUES (:member_id, :token_hash, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 MINUTE))',
            );
            $reset->execute(['member_id' => $memberId, 'token_hash' => hash('sha256', $token)]);
            self::audit($pdo, $actorId, 'member.create', 'member', $memberId, ['displayName' => $name], $ip);
            $pdo->commit();
            return ['member' => self::memberById($memberId), 'resetToken' => $token];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    private static function uniqueUsername(PDO $pdo, string $name): string
    {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name);
        $base = strtolower((string) $ascii);
        $base = trim((string) preg_replace('/[^a-z0-9]+/', '-', $base), '-');
        if ($base === '') $base = 'member';
        $base = substr($base, 0, 24);
        $lookup = $pdo->prepare('SELECT 1 FROM members WHERE username = :username LIMIT 1');
        for ($suffix = 0; $suffix < 1000; $suffix++) {
            $candidate = $suffix === 0 ? $base : substr($base, 0, 24 - strlen((string) $suffix) - 1) . '-' . $suffix;
            $lookup->execute(['username' => $candidate]);
            if ($lookup->fetchColumn() === false) return $candidate;
        }
        throw new RuntimeException('username_unavailable');
    }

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
            . 'm.hue, m.joined_at, m.is_official, m.avatar_url, m.cover_url, '
            . 'EXISTS(SELECT 1 FROM member_premium_overrides mpo WHERE mpo.member_id = m.id) AS premium_override, '
            . self::PREMIUM_DETAILS
            . '(SELECT GROUP_CONCAT(b.code ORDER BY b.sort_order, b.code SEPARATOR ",") FROM member_badges mb '
            . 'INNER JOIN badges b ON b.id = mb.badge_id WHERE mb.member_id = m.id) AS badge_codes, '
            . '(SELECT COUNT(*) FROM posts p WHERE p.author_id = m.id AND p.status = "published") AS posts_count '
            . "FROM members m WHERE " . $filter . " ORDER BY CASE m.role WHEN 'ellene' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.is_official DESC, m.display_name, m.id "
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
        $query = Connection::pdo()->query(
            'SELECT b.code FROM badges b WHERE b.active = 1 '
            . 'OR EXISTS (SELECT 1 FROM member_badges mb WHERE mb.badge_id = b.id) '
            . 'ORDER BY b.sort_order, b.code',
        );
        return array_map('strval', $query->fetchAll(PDO::FETCH_COLUMN));
    }

    public static function badgeCatalog(bool $activeOnly = false): array
    {
        $where = $activeOnly ? 'WHERE b.active = 1' : '';
        $query = Connection::pdo()->query(
            'SELECT b.code, b.label_en, b.label_fr, b.label_es, b.sort_order, b.active, '
            . '(SELECT COUNT(*) FROM member_badges mb WHERE mb.badge_id = b.id) AS assigned_count '
            . 'FROM badges b ' . $where . ' ORDER BY b.sort_order, b.code',
        );
        return array_map(static fn (array $row): array => [
            'code' => (string) $row['code'],
            'labelEn' => (string) $row['label_en'],
            'labelFr' => (string) $row['label_fr'],
            'labelEs' => (string) $row['label_es'],
            'sortOrder' => (int) $row['sort_order'],
            'active' => (bool) $row['active'],
            'assignedCount' => (int) $row['assigned_count'],
        ], $query->fetchAll());
    }

    public static function saveBadge(?string $oldCode, array $badge): array|string
    {
        $pdo = Connection::pdo();
        try {
            if ($oldCode === null) {
                $query = $pdo->prepare(
                    'INSERT INTO badges (code, label_en, label_fr, label_es, sort_order, active) '
                    . 'VALUES (:code, :label_en, :label_fr, :label_es, :sort_order, :active)',
                );
            } else {
                $query = $pdo->prepare(
                    'UPDATE badges SET code=:code, label_en=:label_en, label_fr=:label_fr, '
                    . 'label_es=:label_es, sort_order=:sort_order, active=:active WHERE code=:old_code',
                );
            }
            $params = [
                'code' => $badge['code'], 'label_en' => $badge['labelEn'],
                'label_fr' => $badge['labelFr'], 'label_es' => $badge['labelEs'],
                'sort_order' => $badge['sortOrder'], 'active' => $badge['active'] ? 1 : 0,
            ];
            if ($oldCode !== null) $params['old_code'] = $oldCode;
            $query->execute($params);
            if ($oldCode !== null && $query->rowCount() === 0) {
                $exists = $pdo->prepare('SELECT 1 FROM badges WHERE code = :code');
                $exists->execute(['code' => $oldCode]);
                if ($exists->fetchColumn() === false) return 'not_found';
            }
            self::normalizeBadgeOrders($pdo, (string) $badge['code']);
            return self::badgeByCode((string) $badge['code']);
        } catch (\PDOException $exception) {
            if ((string) $exception->getCode() === '23000') return 'duplicate';
            throw $exception;
        }
    }

    public static function deleteBadge(string $code): string
    {
        $pdo = Connection::pdo();
        $query = $pdo->prepare('SELECT id FROM badges WHERE code = :code');
        $query->execute(['code' => $code]);
        $id = $query->fetchColumn();
        if ($id === false) return 'not_found';
        $assigned = $pdo->prepare('SELECT COUNT(*) FROM member_badges WHERE badge_id = :id');
        $assigned->execute(['id' => $id]);
        if ((int) $assigned->fetchColumn() > 0) return 'in_use';
        $delete = $pdo->prepare('DELETE FROM badges WHERE id = :id');
        $delete->execute(['id' => $id]);
        self::normalizeBadgeOrders($pdo);
        return 'deleted';
    }

    private static function normalizeBadgeOrders(PDO $pdo, string $preferredCode = ''): void
    {
        $query = $pdo->prepare(
            'SELECT code FROM badges ORDER BY sort_order, CASE WHEN code = :preferred THEN 0 ELSE 1 END, code',
        );
        $query->execute(['preferred' => $preferredCode]);
        $codes = $query->fetchAll(PDO::FETCH_COLUMN);
        $update = $pdo->prepare('UPDATE badges SET sort_order = :sort_order WHERE code = :code');
        foreach ($codes as $index => $code) {
            $update->execute(['sort_order' => $index + 1, 'code' => $code]);
        }
    }

    private static function badgeByCode(string $code): ?array
    {
        $query = Connection::pdo()->prepare(
            'SELECT code, label_en, label_fr, label_es, sort_order, active, '
            . '(SELECT COUNT(*) FROM member_badges mb WHERE mb.badge_id = badges.id) AS assigned_count '
            . 'FROM badges WHERE code = :code',
        );
        $query->execute(['code' => $code]);
        $row = $query->fetch();
        return is_array($row) ? [
            'code' => (string) $row['code'], 'labelEn' => (string) $row['label_en'],
            'labelFr' => (string) $row['label_fr'], 'labelEs' => (string) $row['label_es'],
            'sortOrder' => (int) $row['sort_order'], 'active' => (bool) $row['active'],
            'assignedCount' => (int) $row['assigned_count'],
        ] : null;
    }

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

    public static function moderationQueue(array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if (($filters['id'] ?? '') !== '') {
            $where[] = 'p.public_id = :public_id';
            $params['public_id'] = $filters['id'];
        }
        if (($filters['status'] ?? '') !== '') {
            $where[] = 'p.status = :status';
            $params['status'] = $filters['status'];
        }
        if (($filters['category'] ?? '') !== '') {
            $where[] = 'p.category = :category';
            $params['category'] = $filters['category'];
        }
        if (($filters['q'] ?? '') !== '') {
            $where[] = '(p.body LIKE :body OR author.display_name LIKE :name OR author.username LIKE :username)';
            $like = '%' . $filters['q'] . '%';
            $params += ['body' => $like, 'name' => $like, 'username' => $like];
        }
        if (($filters['from'] ?? '') !== '') {
            $where[] = 'p.created_at >= :from_date';
            $params['from_date'] = $filters['from'] . ' 00:00:00';
        }
        if (($filters['to'] ?? '') !== '') {
            $where[] = 'p.created_at < DATE_ADD(:to_date, INTERVAL 1 DAY)';
            $params['to_date'] = $filters['to'] . ' 00:00:00';
        }
        $filter = $where === [] ? '1=1' : implode(' AND ', $where);
        $count = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM posts p INNER JOIN members author ON author.id = p.author_id WHERE ' . $filter,
        );
        $count->execute($params);
        $query = Connection::pdo()->prepare(
            'SELECT p.id, p.public_id, p.category, p.body, p.created_at, p.status, p.reactions_count, p.comments_count, '
            . 'author.public_id AS author_public_id, author.display_name AS author_display_name, '
            . 'author.username AS author_username, author.role AS author_role, media.public_id AS media_public_id '
            . 'FROM posts p INNER JOIN members author ON author.id = p.author_id '
            . 'LEFT JOIN media_assets media ON media.id = p.media_id WHERE ' . $filter . ' '
            . 'ORDER BY p.created_at DESC, p.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $posts = array_map(static fn (array $row): array => self::postDto($row) + [
            'authorName' => (string) $row['author_display_name'],
            'authorUsername' => (string) $row['author_username'],
            'authorRole' => (string) $row['author_role'],
        ], $query->fetchAll());
        return ['posts' => $posts, 'total' => (int) $count->fetchColumn()];
    }

    public static function moderationComments(array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if (($filters['id'] ?? '') !== '') {
            $where[] = 'c.public_id = :public_id';
            $params['public_id'] = $filters['id'];
        }
        if (($filters['status'] ?? '') !== '') {
            $where[] = 'c.status = :status';
            $params['status'] = $filters['status'];
        }
        if (($filters['q'] ?? '') !== '') {
            $where[] = 'c.body LIKE :body';
            $params['body'] = '%' . $filters['q'] . '%';
        }
        if (($filters['author'] ?? '') !== '') {
            $where[] = '(author.display_name LIKE :name OR author.username LIKE :username OR author.public_id LIKE :author_id)';
            $like = '%' . $filters['author'] . '%';
            $params += ['name' => $like, 'username' => $like, 'author_id' => $like];
        }
        if (($filters['module'] ?? '') !== '' && $filters['module'] !== 'wall') {
            $where[] = '1 = 0';
        }
        if (($filters['post'] ?? '') !== '') {
            $where[] = '(p.public_id = :post_id OR p.category = :category)';
            $params['post_id'] = $filters['post'];
            $params['category'] = $filters['post'];
        }
        if (($filters['from'] ?? '') !== '') {
            $where[] = 'c.created_at >= :from_date';
            $params['from_date'] = $filters['from'] . ' 00:00:00';
        }
        if (($filters['to'] ?? '') !== '') {
            $where[] = 'c.created_at < DATE_ADD(:to_date, INTERVAL 1 DAY)';
            $params['to_date'] = $filters['to'] . ' 00:00:00';
        }
        $filter = $where === [] ? '1=1' : implode(' AND ', $where);
        $count = Connection::pdo()->prepare(
            'SELECT COUNT(*) FROM comments c INNER JOIN members author ON author.id = c.author_id '
            . 'INNER JOIN posts p ON p.id = c.post_id WHERE ' . $filter,
        );
        $count->execute($params);
        $query = Connection::pdo()->prepare(
            'SELECT c.id, c.public_id, c.body, c.created_at, c.status, author.public_id AS author_public_id, '
            . 'author.display_name AS author_display_name, author.username AS author_username, p.public_id AS post_public_id, '
            . 'p.body AS post_body, p.category AS post_category, p.status AS post_status '
            . 'FROM comments c INNER JOIN members author ON author.id = c.author_id '
            . 'INNER JOIN posts p ON p.id = c.post_id WHERE ' . $filter . ' '
            . 'ORDER BY c.created_at DESC, c.id DESC LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) $query->bindValue(':' . $key, $value, PDO::PARAM_STR);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $comments = array_map(static fn (array $row): array => [
            'id' => (string) $row['public_id'],
            'text' => (string) $row['body'],
            'createdAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime((string) $row['created_at'] . ' UTC')),
            'status' => (string) $row['status'],
            'authorId' => (string) $row['author_public_id'],
            'authorName' => (string) $row['author_display_name'],
            'authorUsername' => (string) $row['author_username'],
            'postId' => (string) $row['post_public_id'],
            'postText' => (string) $row['post_body'],
            'postCategory' => (string) $row['post_category'],
            'postStatus' => (string) $row['post_status'],
        ], $query->fetchAll());
        return ['comments' => $comments, 'total' => (int) $count->fetchColumn()];
    }

    public static function moderationHistory(string $type, string $publicId, int $page, int $perPage): array|null
    {
        $table = $type === 'post' ? 'posts' : 'comments';
        $lookup = Connection::pdo()->prepare('SELECT id FROM ' . $table . ' WHERE public_id = :public_id LIMIT 1');
        $lookup->execute(['public_id' => $publicId]);
        $targetId = $lookup->fetchColumn();
        if ($targetId === false) return null;

        $actions = $type === 'post'
            ? "(action LIKE 'post.moderate.%' OR action IN ('post.approve', 'post.remove'))"
            : "action LIKE 'comment.moderate.%'";
        $count = Connection::pdo()->prepare('SELECT COUNT(*) FROM audit_log WHERE target_type = :type AND target_id = :target AND ' . $actions);
        $count->execute(['type' => $type, 'target' => (int) $targetId]);
        $query = Connection::pdo()->prepare(
            'SELECT a.action, a.payload, a.created_at, actor.display_name AS actor_name '
            . 'FROM audit_log a LEFT JOIN members actor ON actor.id = a.actor_id '
            . 'WHERE a.target_type = :type AND a.target_id = :target AND ' . $actions
            . ' ORDER BY a.created_at DESC, a.id DESC LIMIT :limit OFFSET :offset',
        );
        $query->bindValue(':type', $type, PDO::PARAM_STR);
        $query->bindValue(':target', (int) $targetId, PDO::PARAM_INT);
        $query->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $query->execute();
        $entries = array_map(static function (array $row): array {
            $payload = is_string($row['payload']) ? json_decode($row['payload'], true) : [];
            $action = (string) $row['action'];
            $decision = str_starts_with($action, 'post.moderate.') || str_starts_with($action, 'comment.moderate.')
                ? substr($action, strrpos($action, '.') + 1)
                : ($action === 'post.approve' ? 'restore' : 'remove');
            return [
                'action' => $decision,
                'actorName' => $row['actor_name'] === null ? null : (string) $row['actor_name'],
                'reason' => is_array($payload) && is_string($payload['reason'] ?? null) ? $payload['reason'] : '',
                'previousStatus' => is_array($payload) && is_string($payload['previousStatus'] ?? null) ? $payload['previousStatus'] : null,
                'status' => is_array($payload) && is_string($payload['status'] ?? null) ? $payload['status'] : null,
                'createdAt' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime((string) $row['created_at'] . ' UTC')),
            ];
        }, $query->fetchAll());
        return ['entries' => $entries, 'total' => (int) $count->fetchColumn()];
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
            if ($action === 'restore') {
                $update = $pdo->prepare("UPDATE posts SET status = 'published', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } elseif ($action === 'hide') {
                $update = $pdo->prepare("UPDATE posts SET status = 'hidden', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } else {
                $update = $pdo->prepare("UPDATE posts SET status = 'removed', removed_at = UTC_TIMESTAMP(), removed_by = :actor WHERE id = :id");
                $update->bindValue(':actor', $actorId, PDO::PARAM_INT);
            }
            $update->bindValue(':id', $postId, PDO::PARAM_INT);
            $update->execute();
            self::audit($pdo, $actorId, 'post.moderate.' . $action, 'post', $postId, ['reason' => $reason, 'previousStatus' => $post['status'], 'status' => $action === 'restore' ? 'published' : ($action === 'hide' ? 'hidden' : 'removed')], $ip);
            $pdo->commit();
            $lookup = $pdo->prepare(
                'SELECT p.id, p.public_id, p.category, p.body, p.created_at, p.status, p.reactions_count, p.comments_count, '
                . 'author.public_id AS author_public_id, author.display_name AS author_display_name, author.username AS author_username, '
                . 'author.role AS author_role, media.public_id AS media_public_id FROM posts p '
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

    public static function moderateComment(string $publicId, int $actorId, string $ip, string $action, string $reason): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT id, post_id, status FROM comments WHERE public_id = :id FOR UPDATE');
            $select->execute(['id' => $publicId]);
            $comment = $select->fetch();
            if (!is_array($comment)) {
                $pdo->rollBack();
                return 'not_found';
            }
            $commentId = (int) $comment['id'];
            $postId = (int) $comment['post_id'];
            if ($action === 'hide') {
                $update = $pdo->prepare("UPDATE comments SET status = 'hidden', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } elseif ($action === 'restore') {
                $update = $pdo->prepare("UPDATE comments SET status = 'published', removed_at = NULL, removed_by = NULL WHERE id = :id");
            } else {
                $update = $pdo->prepare("UPDATE comments SET status = 'removed', removed_at = UTC_TIMESTAMP(), removed_by = :actor WHERE id = :id");
                $update->bindValue(':actor', $actorId, PDO::PARAM_INT);
            }
            $update->bindValue(':id', $commentId, PDO::PARAM_INT);
            $update->execute();
            $recount = $pdo->prepare("UPDATE posts SET comments_count = (SELECT COUNT(*) FROM comments WHERE post_id = :count_post_id AND status = 'published') WHERE id = :post_id");
            $recount->execute(['count_post_id' => $postId, 'post_id' => $postId]);
            self::audit($pdo, $actorId, 'comment.moderate.' . $action, 'comment', $commentId, [
                'reason' => $reason,
                'previousStatus' => $comment['status'],
                'status' => $action === 'restore' ? 'published' : ($action === 'hide' ? 'hidden' : 'removed'),
            ], $ip);
            $pdo->commit();
            return ['id' => $publicId, 'status' => $action === 'restore' ? 'published' : ($action === 'hide' ? 'hidden' : 'removed')];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function createInvitation(int $actorId, ?int $maxUses, ?string $expiresAt, string $ip, ?string $providedCode = null, ?string $recipientEmail = null): array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $code = $providedCode === null ? self::uniqueInvitationCode($pdo) : strtoupper($providedCode);
            $exists = $pdo->prepare('SELECT 1 FROM invitations WHERE code = :code LIMIT 1');
            $exists->execute(['code' => $code]);
            if ($exists->fetchColumn() !== false) throw new RuntimeException('invitation_code_taken');
            $insert = $pdo->prepare('INSERT INTO invitations (code, recipient_email, created_by, max_uses, expires_at) VALUES (:code, :recipient_email, :actor, :max_uses, :expires_at)');
            $insert->execute(['code' => $code, 'recipient_email' => $recipientEmail, 'actor' => $actorId, 'max_uses' => $maxUses, 'expires_at' => $expiresAt]);
            $id = (int) $pdo->lastInsertId();
            self::audit($pdo, $actorId, 'invitation.create', 'invitation', $id, ['maxUses' => $maxUses, 'expiresAt' => $expiresAt, 'recipientEmail' => $recipientEmail], $ip);
            $pdo->commit();
            return self::invitationById($id);
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function markInvitationSent(int $id, int $actorId, string $ip): bool
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT recipient_email, sent_at, revoked_at, expires_at, max_uses, uses_count FROM invitations WHERE id = :id FOR UPDATE');
            $select->execute(['id' => $id]);
            $row = $select->fetch();
            if (!is_array($row) || $row['recipient_email'] === null || $row['sent_at'] !== null || $row['revoked_at'] !== null
                || ($row['expires_at'] !== null && strtotime((string) $row['expires_at'] . ' UTC') <= time())
                || ($row['max_uses'] !== null && (int) $row['uses_count'] >= (int) $row['max_uses'])) {
                $pdo->rollBack();
                return false;
            }
            $pdo->prepare('UPDATE invitations SET sent_at = UTC_TIMESTAMP(), sent_by = :actor WHERE id = :id')->execute(['actor' => $actorId, 'id' => $id]);
            self::audit($pdo, $actorId, 'invitation.mark_sent', 'invitation', $id, [], $ip);
            $pdo->commit();
            return true;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    public static function markInvitationReminded(int $id, int $actorId, string $ip): bool
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $select = $pdo->prepare('SELECT recipient_email, sent_at, revoked_at, expires_at, max_uses, uses_count FROM invitations WHERE id = :id FOR UPDATE');
            $select->execute(['id' => $id]);
            $row = $select->fetch();
            if (!is_array($row) || $row['recipient_email'] === null || $row['sent_at'] === null || $row['revoked_at'] !== null
                || ($row['expires_at'] !== null && strtotime((string) $row['expires_at'] . ' UTC') <= time())
                || ($row['max_uses'] !== null && (int) $row['uses_count'] >= (int) $row['max_uses'])) {
                $pdo->rollBack();
                return false;
            }
            $pdo->prepare('UPDATE invitations SET last_reminded_at = UTC_TIMESTAMP(), last_reminded_by = :actor, reminder_count = reminder_count + 1 WHERE id = :id')->execute(['actor' => $actorId, 'id' => $id]);
            self::audit($pdo, $actorId, 'invitation.remind', 'invitation', $id, [], $ip);
            $pdo->commit();
            return true;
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

    public static function invitation(int $id): ?array
    {
        $query = Connection::pdo()->prepare('SELECT 1 FROM invitations WHERE id = :id');
        $query->execute(['id' => $id]);
        return $query->fetchColumn() === false ? null : self::invitationById($id);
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
        return ['id' => (string) $row['public_id'], 'displayName' => (string) $row['display_name'], 'username' => (string) $row['username'], 'gender' => $row['gender'] === null ? null : (string) $row['gender'], 'bio' => (string) $row['bio'], 'country' => (string) $row['country'], 'joinedAt' => (string) $row['joined_at'], 'role' => (string) $row['role'], 'status' => (string) $row['status'], 'badges' => is_string($badges) && $badges !== '' ? explode(',', $badges) : [], 'avatar' => $row['avatar_url'], 'cover' => str_starts_with($cover, '/api/v1/media/') ? $cover : '/demo/temple-hero.jpg', 'hue' => (int) $row['hue'], 'postsCount' => (int) $row['posts_count'], 'official' => (bool) $row['is_official'], 'premiumOverride' => (bool) ($row['premium_override'] ?? false), 'premiumSubscription' => $row['paid_until'] !== null, 'premiumUntil' => $row['paid_until'] === null ? null : str_replace(' ', 'T', $row['paid_until']) . 'Z', 'legacyPremium' => (bool) $row['legacy_premium']];
    }

    private static function memberById(int $id): array
    {
        $query = Connection::pdo()->prepare(
            'SELECT m.id, m.public_id, m.display_name, m.username, m.gender, m.bio, m.country, m.role, m.status, '
            . 'm.hue, m.joined_at, m.is_official, m.avatar_url, m.cover_url, '
            . 'EXISTS(SELECT 1 FROM member_premium_overrides mpo WHERE mpo.member_id = m.id) AS premium_override, '
            . self::PREMIUM_DETAILS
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
        $query = Connection::pdo()->prepare('SELECT i.id, i.code, i.recipient_email, i.max_uses, i.uses_count, i.expires_at, i.sent_at, i.last_reminded_at, i.reminder_count, i.revoked_at, i.created_at, m.public_id AS activated_member_id, m.display_name AS activated_member_name, iu.used_at FROM invitations i LEFT JOIN invitation_uses iu ON iu.invitation_id = i.id LEFT JOIN members m ON m.id = iu.member_id WHERE i.id = :id ORDER BY iu.used_at');
        $query->execute(['id' => $id]);
        $rows = $query->fetchAll();
        $row = $rows[0];
        $activatedMembers = [];
        foreach ($rows as $activation) {
            if ($activation['activated_member_id'] !== null) $activatedMembers[] = ['id' => (string) $activation['activated_member_id'], 'displayName' => (string) $activation['activated_member_name'], 'activatedAt' => str_replace(' ', 'T', (string) $activation['used_at']) . 'Z'];
        }
        return ['id' => (int) $row['id'], 'code' => (string) $row['code'], 'recipientEmail' => $row['recipient_email'] === null ? null : (string) $row['recipient_email'], 'maxUses' => $row['max_uses'] === null ? null : (int) $row['max_uses'], 'usesCount' => (int) $row['uses_count'], 'remainingUses' => $row['max_uses'] === null ? null : max(0, (int) $row['max_uses'] - (int) $row['uses_count']), 'expiresAt' => $row['expires_at'] === null ? null : str_replace(' ', 'T', (string) $row['expires_at']) . 'Z', 'sentAt' => $row['sent_at'] === null ? null : str_replace(' ', 'T', (string) $row['sent_at']) . 'Z', 'lastRemindedAt' => $row['last_reminded_at'] === null ? null : str_replace(' ', 'T', (string) $row['last_reminded_at']) . 'Z', 'reminderCount' => (int) $row['reminder_count'], 'activatedMembers' => $activatedMembers, 'revokedAt' => $row['revoked_at'] === null ? null : str_replace(' ', 'T', (string) $row['revoked_at']) . 'Z', 'createdAt' => str_replace(' ', 'T', (string) $row['created_at']) . 'Z'];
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
