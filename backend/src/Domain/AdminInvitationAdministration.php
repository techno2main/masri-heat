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

trait AdminInvitationAdministration
{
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

}
