<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Announcements;
use App\Domain\Events;
use App\Domain\Polls;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use InvalidArgumentException;
use DomainException;

final class CommunityController
{
    public static function events(Request $r,array $p=[]): never
    {
        $c=Guard::requireActiveMember($r);$from=self::dateQuery($r->query['from']??null,'from',$r);$to=self::dateQuery($r->query['to']??null,'to',$r);
        if($from!==null&&$to!==null&&$from>$to){Response::error('validation_failed','The from date must not be after to.',422,[],$r->requestId);}
        $kind=$r->query['kind']??null;if($kind!==null&&(!is_string($kind)||!in_array($kind,['tiktok_live','community','premiere'],true))){Response::error('validation_failed','The event kind is invalid.',422,[],$r->requestId);}
        [$page,$perPage]=self::pagination($r);
        $result=Events::search((int)$c['member']['id'],$from,$to,$kind,$page,$perPage);
        Response::json(['data'=>$result['events'],'meta'=>['page'=>$page,'perPage'=>$perPage,'total'=>$result['total'],'totalPages'=>(int)ceil($result['total']/$perPage)]],200,$r->requestId);
    }
    public static function rsvp(Request $r,array $p=[]): never
    {
        $c=Guard::requireActiveMember($r);Csrf::assertValid($r,$c['session']);
        $body=$r->method==='DELETE'?[]:self::body($r,['status']);
        $status=$r->method==='DELETE'?'':($body['status']??null);
        if(!is_string($status)||($status!==''&&!in_array($status,['going','interested'],true))){Response::error('validation_failed','RSVP status must be going or interested.',422,[],$r->requestId);}
        $result=Events::rsvp(self::id($p,$r),(int)$c['member']['id'],(string)$c['member']['role'],$status);
        if($result==='not_found'){Response::error('event_not_found','The event was not found.',404,[],$r->requestId);}
        if($result==='premium_required'){Response::error('premium_required','This event is reserved for Premium members.',403,[],$r->requestId);}
        Response::json(['data'=>$result],200,$r->requestId);
    }
    public static function saveEvent(Request $r,array $p=[]): never
    {
        $c=Guard::requireRole($r,['admin','ellene']);Csrf::assertValid($r,$c['session']);$id=$p['id']??null;
        $body=self::body($r,['title','description','startsAt','durationMin','kind','mediaId','premiumOnly','status']);
        if(is_string($id)){$existing=Events::editable($id);if($existing===null){Response::error('event_not_found','The event was not found.',404,[],$r->requestId);}if(strtotime((string)$existing['startsAt'])<=time()||in_array($existing['status'],['completed','cancelled'],true)){Response::error('event_not_editable','Past or closed events are read-only.',409,[],$r->requestId);}$body=array_replace($existing,$body);}
        $title=self::text($body['title']??null,'title',1,160,$r);$description=self::text($body['description']??null,'description',1,10000,$r);
        $starts=self::dateTime($body['startsAt']??null,'startsAt',$r);$duration=$body['durationMin']??60;
        if(!is_int($duration)||$duration<1||$duration>1440){Response::error('validation_failed','durationMin must be between 1 and 1440.',422,[],$r->requestId);}
        $kind=$body['kind']??null;if(!is_string($kind)||!in_array($kind,['tiktok_live','community','premiere'],true)){Response::error('validation_failed','The event kind is invalid.',422,[],$r->requestId);}
        $premium=$body['premiumOnly']??false;if(!is_bool($premium)){Response::error('validation_failed','premiumOnly must be boolean.',422,[],$r->requestId);}
        $status=$body['status']??'scheduled';if(!is_string($status)||!in_array($status,['scheduled','live','completed','cancelled'],true)){Response::error('validation_failed','The event status is invalid.',422,[],$r->requestId);}
        $media=self::optionalPublicId($body['mediaId']??null,'mediaId',$r);
        try{$event=Events::save(is_string($id)?$id:null,['title'=>$title,'description'=>$description,'startsAt'=>$starts,'durationMin'=>$duration,'kind'=>$kind,'mediaId'=>$media,'premiumOnly'=>$premium,'status'=>$status],(int)$c['member']['id']);}
        catch(InvalidArgumentException $e){Response::error('validation_failed',$e->getMessage(),422,[],$r->requestId);}
        if($event===[]){Response::error('event_not_found','The event was not found.',404,[],$r->requestId);}
        Response::json(['data'=>$event],$id===null?201:200,$r->requestId);
    }
    public static function cancelEvent(Request $r,array $p=[]): never
    {
        $c=Guard::requireRole($r,['admin','ellene']);
        Csrf::assertValid($r,$c['session']);
        $event=Events::editable(self::id($p,$r));
        if($event===null){Response::error('event_not_found','The event was not found.',404,[],$r->requestId);}
        if(strtotime((string)$event['startsAt'])<=time()||in_array($event['status'],['completed','cancelled'],true)){
            Response::error('event_not_editable','Past or closed events are read-only.',409,[],$r->requestId);
        }
        if(!Events::cancel(self::id($p,$r),(int)$c['member']['id'])){
            Response::error('event_not_found','The event was not found.',404,[],$r->requestId);
        }
        Response::noContent($r->requestId);
    }
    public static function polls(Request $r,array $p=[]): never
    {$c=Guard::requireActiveMember($r);Response::json(['data'=>Polls::all((int)$c['member']['id'])],200,$r->requestId);}
    public static function vote(Request $r,array $p=[]): never
    {
        $c=Guard::requireActiveMember($r);Csrf::assertValid($r,$c['session']);$b=self::body($r,['optionId']);$option=$b['optionId']??null;
        if(!is_string($option)||preg_match('/\A[a-h]\z/D',$option)!==1){Response::error('validation_failed','optionId must identify a poll option.',422,[],$r->requestId);}
        $result=Polls::vote(self::id($p,$r),$option,(int)$c['member']['id']);
        if($result==='not_found'){Response::error('poll_not_found','The poll was not found.',404,[],$r->requestId);}
        if($result==='closed'){Response::error('poll_closed','The poll is closed.',410,[],$r->requestId);}
        if($result==='already_voted'){Response::error('already_voted','You have already voted in this poll.',409,[],$r->requestId);}
        if($result==='invalid_option'){Response::error('validation_failed','The option does not belong to this poll.',422,[],$r->requestId);}
        Response::json(['data'=>$result],200,$r->requestId);
    }
    public static function savePoll(Request $r,array $p=[]): never
    {
        $c=Guard::requireRole($r,['admin','ellene']);Csrf::assertValid($r,$c['session']);$id=$p['id']??null;$b=self::body($r,['question','closesAt','options','closed']);
        if(is_string($id)){$existing=Polls::editable($id);if($existing===null){Response::error('poll_not_found','The poll was not found.',404,[],$r->requestId);}$b=array_replace($existing,$b);}
        $question=self::text($b['question']??null,'question',1,200,$r);$closes=self::dateTime($b['closesAt']??null,'closesAt',$r);
        $options=$b['options']??[];if(!is_array($options)||(!array_is_list($options))||($id===null&&count($options)<2)||count($options)>8){Response::error('validation_failed','A poll requires between 2 and 8 options.',422,[],$r->requestId);}
        $clean=[];foreach($options as $o){if(!is_array($o)||array_diff(array_keys($o),['label'])!==[]){Response::error('validation_failed','Each option must contain only a label.',422,[],$r->requestId);}$clean[]=['label'=>self::text($o['label']??null,'option label',1,120,$r)];}
        if($id!==null&&array_key_exists('options',$b)&&count($clean)!==0&&count($clean)<2){Response::error('validation_failed','At least two options are required.',422,[],$r->requestId);}
        $closed=$b['closed']??false;if(!is_bool($closed)){Response::error('validation_failed','closed must be boolean.',422,[],$r->requestId);}
        try{$poll=Polls::save(is_string($id)?$id:null,$question,$closes,$clean,(int)$c['member']['id'],$closed);}
        catch(DomainException $e){Response::error('poll_has_votes','Options cannot change after voting starts.',409,[],$r->requestId);}
        if($poll===[]){Response::error('poll_not_found','The poll was not found.',404,[],$r->requestId);}
        Response::json(['data'=>$poll],$id===null?201:200,$r->requestId);
    }
    public static function deletePoll(Request $r,array $p=[]): never
    {
        $c=Guard::requireRole($r,['admin','ellene']);
        Csrf::assertValid($r,$c['session']);
        if(!Polls::delete(self::id($p,$r),(int)$c['member']['id'])){
            Response::error('poll_not_found','The poll was not found.',404,[],$r->requestId);
        }
        Response::noContent($r->requestId);
    }
    public static function announcements(Request $r,array $p=[]): never
    {Guard::requireActiveMember($r);Response::json(['data'=>Announcements::published()],200,$r->requestId);}
    public static function saveAnnouncement(Request $r,array $p=[]): never
    {
        $c=Guard::requireRole($r,['admin','ellene']);Csrf::assertValid($r,$c['session']);$id=$p['id']??null;
        $b=self::body($r,['kind','title','body','mediaId','publishedOn','status']);if(is_string($id)){$existing=Announcements::editable($id);if($existing===null){Response::error('announcement_not_found','The announcement was not found.',404,[],$r->requestId);}$b=array_replace($existing,$b);}$kind=$b['kind']??null;
        if(!is_string($kind)||!in_array($kind,['news','announcement','photo','video'],true)){Response::error('validation_failed','The announcement kind is invalid.',422,[],$r->requestId);}
        $title=self::text($b['title']??null,'title',1,160,$r);$body=self::text($b['body']??null,'body',1,20000,$r);
        $date=self::dateQuery($b['publishedOn']??null,'publishedOn',$r);if($date===null){Response::error('validation_failed','publishedOn is required.',422,[],$r->requestId);}$status=$b['status']??'published';if(!is_string($status)||!in_array($status,['draft','published','archived'],true)){Response::error('validation_failed','The announcement status is invalid.',422,[],$r->requestId);}
        $media=self::optionalPublicId($b['mediaId']??null,'mediaId',$r);
        try{$item=Announcements::save(is_string($id)?$id:null,['kind'=>$kind,'title'=>$title,'body'=>$body,'mediaId'=>$media,'publishedOn'=>$date,'status'=>$status],(int)$c['member']['id']);}
        catch(InvalidArgumentException $e){Response::error('validation_failed',$e->getMessage(),422,[],$r->requestId);}
        if($item===[]){Response::error('announcement_not_found','The announcement was not found.',404,[],$r->requestId);}
        Response::json(['data'=>$item],$id===null?201:200,$r->requestId);
    }
    public static function archiveAnnouncement(Request $r,array $p=[]): never
    {$c=Guard::requireRole($r,['admin','ellene']);Csrf::assertValid($r,$c['session']);if(!Announcements::archive(self::id($p,$r),(int)$c['member']['id'])){Response::error('announcement_not_found','The announcement was not found.',404,[],$r->requestId);}Response::noContent($r->requestId);}

    private static function body(Request $r,array $allowed): array
    {if($r->jsonError!==null){Response::error('invalid_json','The request body must contain valid JSON.',400,[],$r->requestId);}if(!is_array($r->json)||($r->json!==[]&&array_is_list($r->json))){Response::error('validation_failed','A JSON object is required.',422,[],$r->requestId);}$unknown=array_diff(array_map('strval',array_keys($r->json)),$allowed);if($unknown!==[]){Response::error('validation_failed','The request contains unsupported fields.',422,['unknownFields'=>array_values($unknown)],$r->requestId);}return $r->json;}
    private static function text(mixed $v,string $field,int $min,int $max,Request $r): string
    {if(!is_string($v)||!mb_check_encoding($v,'UTF-8')){Response::error('validation_failed','A valid '.$field.' is required.',422,[],$r->requestId);}$v=trim($v);$n=mb_strlen($v,'UTF-8');if($n<$min||$n>$max||preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/',$v)){Response::error('validation_failed','The '.$field.' length is invalid.',422,[],$r->requestId);}return $v;}
    private static function dateQuery(mixed $v,string $field,Request $r): ?string
    {if($v===null||$v==='')return null;if(!is_string($v)||preg_match('/\A\d{4}-\d{2}-\d{2}\z/D',$v)!==1||!checkdate((int)substr($v,5,2),(int)substr($v,8,2),(int)substr($v,0,4))){Response::error('validation_failed','The '.$field.' date must use YYYY-MM-DD.',422,[],$r->requestId);}return $v;}
    private static function dateTime(mixed $v,string $field,Request $r): string
    {if(!is_string($v)||preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?\z/D',$v)!==1){Response::error('validation_failed','The '.$field.' datetime is invalid.',422,[],$r->requestId);}try{$d=new \DateTimeImmutable($v,new \DateTimeZone('UTC'));}catch(\Throwable){Response::error('validation_failed','The '.$field.' datetime is invalid.',422,[],$r->requestId);}return $d->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s');}
    private static function optionalPublicId(mixed $v,string $field,Request $r): ?string
    {if($v===null)return null;if(!is_string($v)||preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D',$v)!==1){Response::error('validation_failed','The '.$field.' is invalid.',422,[],$r->requestId);}return $v;}
    private static function id(array $p,Request $r): string
    {$id=$p['id']??'';if(preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D',$id)!==1){Response::error('not_found','The requested resource was not found.',404,[],$r->requestId);}return $id;}
    private static function pagination(Request $r): array
    {$page=self::integer($r->query['page']??null,1,1,100000000,$r);$per=self::integer($r->query['per_page']??null,20,1,50,$r);return[$page,$per];}
    private static function integer(mixed $v,int $default,int $min,int $max,Request $r): int
    {if($v===null||$v==='')return $default;if((!is_string($v)&&!is_int($v))||preg_match('/\A[0-9]+\z/D',(string)$v)!==1){Response::error('validation_failed','A pagination value is invalid.',422,[],$r->requestId);}$n=filter_var($v,FILTER_VALIDATE_INT);if($n===false||$n<$min||$n>$max){Response::error('validation_failed','A pagination value is out of range.',422,[],$r->requestId);}return$n;}
}
