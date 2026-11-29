<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use Throwable;

final class Polls
{
    /** @return array<string,mixed>|null */
    public static function editable(string $publicId): ?array
    {
        $q=Connection::pdo()->prepare('SELECT question,closes_at,status FROM polls WHERE public_id=:id');$q->execute(['id'=>$publicId]);$r=$q->fetch();
        if(!is_array($r))return null;
        return ['question'=>$r['question'],'closesAt'=>str_replace(' ','T',$r['closes_at']).'Z','closed'=>$r['status']==='closed'];
    }

    /** @return list<array<string, mixed>> */
    public static function all(int $memberId): array
    {
        $pdo=Connection::pdo();
        $q=$pdo->prepare('SELECT p.id,p.public_id,p.question,p.closes_at,p.status,p.created_at, '
            . '(p.status = \'closed\' OR p.closes_at <= UTC_TIMESTAMP()) AS is_closed, '
            . '(SELECT po.position FROM poll_votes v INNER JOIN poll_options po ON po.id=v.option_id AND po.poll_id=v.poll_id '
            . 'WHERE v.poll_id=p.id AND v.member_id=:member_id) AS my_option '
            . 'FROM polls p ORDER BY p.created_at DESC,p.id DESC');
        $q->execute(['member_id'=>$memberId]); $rows=$q->fetchAll();
        $options=$pdo->prepare('SELECT id,label,votes_count,position FROM poll_options WHERE poll_id=:poll_id ORDER BY position,id');
        $result=[];
        foreach ($rows as $row) {
            $options->execute(['poll_id'=>$row['id']]);
            $result[]=['id'=>$row['public_id'],'question'=>$row['question'],'closesAt'=>str_replace(' ','T',$row['closes_at']).'Z',
                'closed'=>(bool)$row['is_closed'],'myVote'=>$row['my_option'] === null ? null : self::optionKey((int)$row['my_option']),
                'options'=>array_map(static fn(array $o): array=>['id'=>self::optionKey((int)$o['position']),'label'=>$o['label'],'votes'=>(int)$o['votes_count']],$options->fetchAll())];
        }
        return $result;
    }

    /** @return 'not_found'|'closed'|'already_voted'|'invalid_option'|array<string,mixed> */
    public static function vote(string $publicId,string $optionKey,int $memberId): array|string
    {
        $pdo=Connection::pdo(); $pdo->beginTransaction();
        try {
            $q=$pdo->prepare('SELECT id,status,closes_at FROM polls WHERE public_id=:id FOR UPDATE'); $q->execute(['id'=>$publicId]); $poll=$q->fetch();
            if (!is_array($poll)) { $pdo->rollBack(); return 'not_found'; }
            if ($poll['status']==='closed' || strtotime((string)$poll['closes_at'].' UTC') <= time()) { $pdo->rollBack(); return 'closed'; }
            $optionPosition=self::optionPosition($optionKey);
            if($optionPosition===null){$pdo->rollBack();return 'invalid_option';}
            $option=$pdo->prepare('SELECT id FROM poll_options WHERE position=:position AND poll_id=:poll_id FOR UPDATE');
            $option->execute(['position'=>$optionPosition,'poll_id'=>$poll['id']]);$optionId=$option->fetchColumn();
            if ($optionId===false) { $pdo->rollBack(); return 'invalid_option'; }
            $optionId=(int)$optionId;
            $existing=$pdo->prepare('SELECT option_id FROM poll_votes WHERE poll_id=:poll_id AND member_id=:member_id FOR UPDATE');
            $existing->execute(['poll_id'=>$poll['id'],'member_id'=>$memberId]);
            if ($existing->fetchColumn()!==false) { $pdo->rollBack(); return 'already_voted'; }
            $insert=$pdo->prepare('INSERT INTO poll_votes (poll_id,option_id,member_id) VALUES (:poll_id,:option_id,:member_id)');
            $insert->execute(['poll_id'=>$poll['id'],'option_id'=>$optionId,'member_id'=>$memberId]);
            $update=$pdo->prepare('UPDATE poll_options SET votes_count=votes_count+1 WHERE id=:id'); $update->execute(['id'=>$optionId]);
            $pdo->commit();
            return ['myVote'=>$optionKey,'options'=>self::options((int)$poll['id'])];
        } catch (Throwable $exception) { if($pdo->inTransaction()){$pdo->rollBack();} throw $exception; }
    }

    /** @param list<array{label:string}> $options */
    public static function save(?string $publicId,string $question,string $closesAt,array $options,int $actorId,bool $closed=false): array
    {
        $pdo=Connection::pdo();$pdo->beginTransaction();
        try {
            if($publicId===null){
                $q=$pdo->prepare('INSERT INTO polls (public_id,question,closes_at,status,created_by) VALUES (:id,:question,:closes,:status,:actor)');
                $q->execute(['id'=>Ulid::generate(),'question'=>$question,'closes'=>$closesAt,'status'=>$closed?'closed':'open','actor'=>$actorId]);$id=(int)$pdo->lastInsertId();
            }else{
                $q=$pdo->prepare('SELECT id FROM polls WHERE public_id=:id FOR UPDATE');$q->execute(['id'=>$publicId]);$value=$q->fetchColumn();
                if($value===false){$pdo->rollBack();return [];}$id=(int)$value;
                $u=$pdo->prepare('UPDATE polls SET question=:question,closes_at=:closes,status=:status WHERE id=:id');
                $u->execute(['question'=>$question,'closes'=>$closesAt,'status'=>$closed?'closed':'open','id'=>$id]);
                if($options!==[]){
                    $count=$pdo->prepare('SELECT COUNT(*) FROM poll_votes WHERE poll_id=:id');$count->execute(['id'=>$id]);
                    if((int)$count->fetchColumn()>0){throw new \DomainException('Options cannot be replaced after voting starts.');}
                    $delete=$pdo->prepare('DELETE FROM poll_options WHERE poll_id=:id');$delete->execute(['id'=>$id]);
                }
            }
            foreach($options as $position=>$option){$insert=$pdo->prepare('INSERT INTO poll_options (poll_id,label,position) VALUES (:poll,:label,:position)');
                $insert->execute(['poll'=>$id,'label'=>$option['label'],'position'=>$position+1]);}
            $audit=$pdo->prepare('INSERT INTO audit_log (actor_id,action,target_type,target_id) VALUES (:actor,:action,\'poll\',:id)');
            $audit->execute(['actor'=>$actorId,'action'=>$publicId===null?'poll.create':($closed?'poll.close':'poll.update'),'id'=>$id]);
            $pdo->commit();return self::find($id);
        }catch(Throwable $e){if($pdo->inTransaction()){$pdo->rollBack();}throw $e;}
    }

    public static function delete(string $publicId, int $actorId): bool
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare('SELECT id FROM polls WHERE public_id = :id FOR UPDATE');
            $query->execute(['id' => $publicId]);
            $pollId = $query->fetchColumn();
            if ($pollId === false) {
                $pdo->rollBack();
                return false;
            }
            $audit = $pdo->prepare(
                'INSERT INTO audit_log (actor_id, action, target_type, target_id) '
                . 'VALUES (:actor, \'poll.delete\', \'poll\', :id)',
            );
            $audit->execute(['actor' => $actorId, 'id' => $pollId]);
            $delete = $pdo->prepare('DELETE FROM polls WHERE id = :id');
            $delete->execute(['id' => $pollId]);
            $pdo->commit();
            return true;
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
    }

    private static function find(int $id): array
    {
        $q=Connection::pdo()->prepare('SELECT public_id,question,closes_at,status FROM polls WHERE id=:id');$q->execute(['id'=>$id]);$r=$q->fetch();
        return ['id'=>$r['public_id'],'question'=>$r['question'],'closesAt'=>str_replace(' ','T',$r['closes_at']).'Z','closed'=>$r['status']==='closed','options'=>self::options($id)];
    }
    private static function options(int $pollId): array
    {
        $q=Connection::pdo()->prepare('SELECT id,label,votes_count,position FROM poll_options WHERE poll_id=:id ORDER BY position,id');$q->execute(['id'=>$pollId]);
        return array_map(static fn(array $r):array=>['id'=>self::optionKey((int)$r['position']),'label'=>$r['label'],'votes'=>(int)$r['votes_count']],$q->fetchAll());
    }
    private static function optionKey(int $position): string
    {return chr(96+$position);}
    private static function optionPosition(string $key): ?int
    {$key=strtolower($key);if(preg_match('/\A[a-h]\z/D',$key)!==1)return null;return ord($key)-96;}
}
