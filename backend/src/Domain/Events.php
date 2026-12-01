<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use Throwable;

final class Events
{
    /** @return array<string,mixed>|null */
    public static function editable(string $publicId): ?array
    {
        $q=Connection::pdo()->prepare('SELECT e.title,e.description,e.starts_at,e.duration_min,e.kind,m.public_id AS media_id,e.premium_only,e.status '
            . 'FROM events e LEFT JOIN media_assets m ON m.id=e.media_id WHERE e.public_id=:id');$q->execute(['id'=>$publicId]);$r=$q->fetch();
        if(!is_array($r))return null;
        return ['title'=>$r['title'],'description'=>$r['description'],'startsAt'=>str_replace(' ','T',$r['starts_at']).'Z',
            'durationMin'=>(int)$r['duration_min'],'kind'=>$r['kind'],'mediaId'=>$r['media_id'],'premiumOnly'=>(bool)$r['premium_only'],'status'=>$r['status']];
    }

    /** @return array{events: list<array<string, mixed>>, total: int} */
    public static function search(int $viewerId, ?string $from, ?string $to, ?string $kind, int $page, int $perPage): array
    {
        $where = ['1 = 1'];
        $params = ['viewer_id' => $viewerId];
        if ($from !== null) { $where[] = 'e.starts_at >= :from_date'; $params['from_date'] = $from . ' 00:00:00'; }
        if ($to !== null) { $where[] = 'e.starts_at < DATE_ADD(:to_date, INTERVAL 1 DAY)'; $params['to_date'] = $to . ' 00:00:00'; }
        if ($kind !== null) { $where[] = 'e.kind = :kind'; $params['kind'] = $kind; }
        $filter = implode(' AND ', $where);
        $count = Connection::pdo()->prepare('SELECT COUNT(*) FROM events e WHERE ' . $filter);
        $count->execute(array_diff_key($params, ['viewer_id' => true]));
        $statement = Connection::pdo()->prepare(
            'SELECT e.public_id, e.title, e.description, e.starts_at, e.duration_min, e.kind, creator.public_id AS creator_public_id, '
            . 'media.public_id AS media_public_id, e.premium_only, e.attendees_count, e.status, '
            . '(SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id AND r.status = \'going\') AS going_count, '
            . '(SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id AND r.status = \'interested\') AS interested_count, '
            . '(SELECT r.status FROM event_rsvps r WHERE r.event_id = e.id AND r.member_id = :viewer_id) AS rsvp '
            . 'FROM events e LEFT JOIN media_assets media ON media.id = e.media_id LEFT JOIN members creator ON creator.id = e.created_by WHERE ' . $filter
            . ' ORDER BY e.starts_at ASC, e.id ASC LIMIT :limit OFFSET :offset',
        );
        foreach ($params as $key => $value) { $statement->bindValue(':' . $key, $value); }
        $statement->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $statement->bindValue(':offset', ($page - 1) * $perPage, PDO::PARAM_INT);
        $statement->execute();
        $events = array_map(static fn (array $row): array => [
            'id' => (string) $row['public_id'], 'title' => (string) $row['title'],
            'createdBy' => (string) $row['creator_public_id'],
            'description' => (string) $row['description'], 'date' => str_replace(' ', 'T', (string) $row['starts_at']) . 'Z',
            'durationMin' => (int) $row['duration_min'], 'kind' => (string) $row['kind'],
            'image' => is_string($row['media_public_id']) ? '/api/v1/media/' . $row['media_public_id'] : '/demo/event-live.jpg',
            'attendees' => (int) $row['going_count'], 'interested' => (int) $row['interested_count'], 'premiumOnly' => (bool) $row['premium_only'],
            'status' => (string) $row['status'], 'rsvp' => $row['rsvp'] === null ? null : (string) $row['rsvp'],
        ], $statement->fetchAll());
        return ['events' => $events, 'total' => (int) $count->fetchColumn()];
    }

    /** @return 'premium_required'|'not_found'|array<string, mixed> */
    public static function rsvp(string $publicId, int $memberId, string $role, string $status): array|string
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare('SELECT id, premium_only FROM events WHERE public_id = :id AND status <> \'cancelled\' FOR UPDATE');
            $query->execute(['id' => $publicId]);
            $event = $query->fetch();
            if (!is_array($event)) { $pdo->rollBack(); return 'not_found'; }
            if ((bool) $event['premium_only'] && !in_array($role, ['premium', 'admin', 'ellene'], true)) {
                $pdo->rollBack(); return 'premium_required';
            }
            $eventId = (int) $event['id'];
            $previousQuery = $pdo->prepare('SELECT status FROM event_rsvps WHERE event_id = :event_id AND member_id = :member_id FOR UPDATE');
            $previousQuery->execute(['event_id' => $eventId, 'member_id' => $memberId]);
            $previous = $previousQuery->fetchColumn();
            if ($previous === $status) {
                $pdo->commit();
                return ['status' => $status, 'attendees' => self::attendees($eventId)];
            }
            if ($status === '') {
                $delete = $pdo->prepare('DELETE FROM event_rsvps WHERE event_id = :event_id AND member_id = :member_id');
                $delete->execute(['event_id' => $eventId, 'member_id' => $memberId]);
            } else {
                $upsert = $pdo->prepare('INSERT INTO event_rsvps (event_id, member_id, status) VALUES (:event_id, :member_id, :status) '
                    . 'ON DUPLICATE KEY UPDATE status = VALUES(status)');
                $upsert->execute(['event_id' => $eventId, 'member_id' => $memberId, 'status' => $status]);
            }
            $delta = ($status === 'going' ? 1 : 0) - ($previous === 'going' ? 1 : 0);
            if ($delta !== 0) {
                $update = $pdo->prepare('UPDATE events SET attendees_count = GREATEST(0, CAST(attendees_count AS SIGNED) + :delta) WHERE id = :id');
                $update->execute(['delta' => $delta, 'id' => $eventId]);
            }
            $pdo->commit();
            return ['status' => $status === '' ? null : $status, 'attendees' => self::attendees($eventId)];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) { $pdo->rollBack(); }
            throw $exception;
        }
    }

    private static function attendees(int $eventId): int
    {
        $query = Connection::pdo()->prepare('SELECT attendees_count FROM events WHERE id = :id');
        $query->execute(['id' => $eventId]);
        return (int) $query->fetchColumn();
    }

    /** @param array<string, mixed> $data */
    public static function save(?string $publicId, array $data, int $actorId): array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $mediaId = null;
            if (isset($data['mediaId'])) {
                $media = $pdo->prepare('SELECT id FROM media_assets WHERE public_id = :id');
                $media->execute(['id' => $data['mediaId']]);
                $mediaValue = $media->fetchColumn();
                if ($mediaValue === false) { throw new \InvalidArgumentException('The media was not found.'); }
                $mediaId = (int) $mediaValue;
            }
            if ($publicId === null) {
                $insert = $pdo->prepare('INSERT INTO events (public_id,title,description,starts_at,duration_min,kind,media_id,premium_only,status,created_by) '
                    . 'VALUES (:public_id,:title,:description,:starts_at,:duration_min,:kind,:media_id,:premium_only,:status,:actor_id)');
                $newId = Ulid::generate();
                $insert->execute(['public_id'=>$newId,'title'=>$data['title'],'description'=>$data['description'],'starts_at'=>$data['startsAt'],
                    'duration_min'=>$data['durationMin'],'kind'=>$data['kind'],'media_id'=>$mediaId,'premium_only'=>$data['premiumOnly'] ? 1 : 0,
                    'status'=>$data['status'],'actor_id'=>$actorId]);
                $id = (int) $pdo->lastInsertId();
                Notifications::eventCreated($id, $actorId);
            } else {
                $find = $pdo->prepare('SELECT id FROM events WHERE public_id = :id FOR UPDATE'); $find->execute(['id'=>$publicId]);
                $idValue = $find->fetchColumn(); if ($idValue === false) { $pdo->rollBack(); return []; } $id = (int) $idValue;
                $update = $pdo->prepare('UPDATE events SET title=:title,description=:description,starts_at=:starts_at,duration_min=:duration_min,'
                    . 'kind=:kind,media_id=:media_id,premium_only=:premium_only,status=:status WHERE id=:id');
                $update->execute(['title'=>$data['title'],'description'=>$data['description'],'starts_at'=>$data['startsAt'],'duration_min'=>$data['durationMin'],
                    'kind'=>$data['kind'],'media_id'=>$mediaId,'premium_only'=>$data['premiumOnly'] ? 1 : 0,'status'=>$data['status'],'id'=>$id]);
            }
            self::audit($pdo, $actorId, $publicId === null ? 'event.create' : 'event.update', 'event', $id);
            $pdo->commit();
            return self::findByInternalId($id);
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) { $pdo->rollBack(); }
            throw $exception;
        }
    }

    public static function cancel(string $publicId, int $actorId): bool
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare('SELECT id, status FROM events WHERE public_id = :id FOR UPDATE');
            $query->execute(['id' => $publicId]);
            $event = $query->fetch();
            if (!is_array($event)) {
                $pdo->rollBack();
                return false;
            }
            if ($event['status'] !== 'cancelled') {
                $update = $pdo->prepare('UPDATE events SET status = \'cancelled\' WHERE id = :id');
                $update->execute(['id' => (int) $event['id']]);
                self::audit($pdo, $actorId, 'event.cancel', 'event', (int) $event['id']);
            }
            $pdo->commit();
            return true;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) { $pdo->rollBack(); }
            throw $exception;
        }
    }

    public static function findByInternalId(int $id): array
    {
        $q = Connection::pdo()->prepare('SELECT public_id,title,description,starts_at,duration_min,kind,premium_only,attendees_count,status '
            . 'FROM events WHERE id=:id'); $q->execute(['id'=>$id]); $r=$q->fetch();
        return ['id'=>$r['public_id'],'title'=>$r['title'],'description'=>$r['description'],'date'=>str_replace(' ','T',$r['starts_at']).'Z',
            'durationMin'=>(int)$r['duration_min'],'kind'=>$r['kind'],'premiumOnly'=>(bool)$r['premium_only'],'attendees'=>(int)$r['attendees_count'],'status'=>$r['status']];
    }

    private static function audit(PDO $pdo, int $actorId, string $action, string $type, int $targetId): void
    {
        $q=$pdo->prepare('INSERT INTO audit_log (actor_id,action,target_type,target_id) VALUES (:actor,:action,:type,:target)');
        $q->execute(['actor'=>$actorId,'action'=>$action,'type'=>$type,'target'=>$targetId]);
    }
}
