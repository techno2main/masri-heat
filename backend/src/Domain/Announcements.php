<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use Throwable;

final class Announcements
{
    /** @return array<string,mixed>|null */
    public static function editable(string $publicId): ?array
    {
        $q=Connection::pdo()->prepare('SELECT a.kind,a.title,a.body,m.public_id AS media_id,a.published_on,a.status FROM announcements a '
            . 'LEFT JOIN media_assets m ON m.id=a.media_id WHERE a.public_id=:id');$q->execute(['id'=>$publicId]);$r=$q->fetch();
        if(!is_array($r))return null;
        return ['kind'=>$r['kind'],'title'=>$r['title'],'body'=>$r['body'],'mediaId'=>$r['media_id'],'publishedOn'=>$r['published_on'],'status'=>$r['status']];
    }

    /** @return list<array<string,mixed>> */
    public static function published(): array
    {
        $q=Connection::pdo()->query("SELECT a.public_id,a.kind,a.title,a.body,a.published_on,m.public_id AS media_id,m.mime_type AS media_mime FROM announcements a LEFT JOIN media_assets m ON m.id=a.media_id WHERE a.status='published' ORDER BY a.published_on DESC,a.id DESC");
        return array_map(static fn(array $r):array=>['id'=>$r['public_id'],'kind'=>$r['kind'],'title'=>$r['title'],'body'=>$r['body'],'date'=>$r['published_on'],
            'mediaId'=>is_string($r['media_id'])?$r['media_id']:null,
            'mediaType'=>is_string($r['media_mime'])&&str_starts_with($r['media_mime'],'video/')?'video':'image',
            'mediaUrl'=>is_string($r['media_id'])?'/api/v1/media/'.$r['media_id']:null,
            'image'=>is_string($r['media_id'])?'/api/v1/media/'.$r['media_id']:null],$q->fetchAll());
    }

    /** @param array<string,mixed> $data */
    public static function save(?string $publicId,array $data,int $actorId): array
    {
        $pdo=Connection::pdo();$pdo->beginTransaction();
        try{
            $mediaId=null;if(isset($data['mediaId'])){$q=$pdo->prepare('SELECT id FROM media_assets WHERE public_id=:id');$q->execute(['id'=>$data['mediaId']]);$m=$q->fetchColumn();if($m===false){throw new \InvalidArgumentException('The media was not found.');}$mediaId=(int)$m;}
            $wasPublished=false;
            if($publicId===null){$q=$pdo->prepare('INSERT INTO announcements (public_id,author_id,kind,title,body,media_id,published_on,status) VALUES (:id,:actor,:kind,:title,:body,:media,:date,:status)');
                $q->execute(['id'=>Ulid::generate(),'actor'=>$actorId,'kind'=>$data['kind'],'title'=>$data['title'],'body'=>$data['body'],'media'=>$mediaId,'date'=>$data['publishedOn'],'status'=>$data['status']]);$id=(int)$pdo->lastInsertId();
                $wasPublished=false;
            }else{$q=$pdo->prepare('SELECT id,status FROM announcements WHERE public_id=:id FOR UPDATE');$q->execute(['id'=>$publicId]);$r=$q->fetch();if(!is_array($r)){$pdo->rollBack();return [];}$id=(int)$r['id'];$wasPublished=$r['status']==='published';
                $u=$pdo->prepare('UPDATE announcements SET kind=:kind,title=:title,body=:body,media_id=:media,published_on=:date,status=:status WHERE id=:id');
                $u->execute(['kind'=>$data['kind'],'title'=>$data['title'],'body'=>$data['body'],'media'=>$mediaId,'date'=>$data['publishedOn'],'status'=>$data['status'],'id'=>$id]);}
            if($data['status']==='published'&&!$wasPublished){Notifications::announcementPublished($id,$actorId);}
            $audit=$pdo->prepare('INSERT INTO audit_log (actor_id,action,target_type,target_id) VALUES (:actor,:action,\'announcement\',:id)');
            $audit->execute(['actor'=>$actorId,'action'=>$publicId===null?'announcement.create':'announcement.update','id'=>$id]);
            $pdo->commit();return self::byId($id);
        }catch(Throwable $e){if($pdo->inTransaction()){$pdo->rollBack();}throw $e;}
    }
    public static function archive(string $publicId,int $actorId): bool
    {
        $pdo=Connection::pdo();$pdo->beginTransaction();
        try{$q=$pdo->prepare('SELECT id FROM announcements WHERE public_id=:id FOR UPDATE');$q->execute(['id'=>$publicId]);$id=$q->fetchColumn();
            if($id===false){$pdo->rollBack();return false;}
            $u=$pdo->prepare("UPDATE announcements SET status='archived' WHERE id=:id");$u->execute(['id'=>$id]);
            $a=$pdo->prepare('INSERT INTO audit_log (actor_id,action,target_type,target_id) VALUES (:actor,\'announcement.archive\',\'announcement\',:id)');$a->execute(['actor'=>$actorId,'id'=>$id]);
            $pdo->commit();return true;
        }catch(Throwable $e){if($pdo->inTransaction()){$pdo->rollBack();}throw $e;}
    }
    private static function byId(int $id): array
    {$q=Connection::pdo()->prepare('SELECT public_id,kind,title,body,published_on,status FROM announcements WHERE id=:id');$q->execute(['id'=>$id]);return $q->fetch();}
}
