<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\AdminShop;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

final class AdminShopController
{
    private const ROLES = ['admin', 'ellene'];

    public static function products(Request $request): never
    {
        Guard::requireRole($request, self::ROLES);
        [$page,$perPage]=self::pagination($request);
        $status=self::filter($request,'status',['draft','active','archived']);
        $category=self::filter($request,'category',['apparel','jewelry','music','digital']);
        $search=$request->query['q']??'';
        if(!is_string($search)||strlen($search)>100) self::fail($request,'validation_failed',422);
        $result=AdminShop::products($page,$perPage,$status,$category,$search);
        Response::json(['data'=>$result['items'],'meta'=>['page'=>$page,'perPage'=>$perPage,'total'=>$result['total']]],200,$request->requestId);
    }

    public static function saveProduct(Request $request,array $parameters=[]):never
    {
        $context=Guard::requireRole($request,self::ROLES); Csrf::assertValid($request,$context['session']);
        $body=self::body($request); $fields=['slug','name','category','digital','price','mediaId','description','featured','stockQuantity','status'];
        if(array_diff(array_keys($body),$fields)!==[]||array_diff($fields,array_keys($body))!==[]) self::fail($request,'validation_failed',422);
        $slug=$body['slug'];$name=$body['name'];$category=$body['category'];$digital=$body['digital'];$price=$body['price'];$media=$body['mediaId'];$description=$body['description'];$featured=$body['featured'];$stock=$body['stockQuantity'];$status=$body['status'];
        if(!is_string($slug)||preg_match('/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/',$slug)!==1||strlen($slug)>60||!is_string($name)||trim($name)===''||mb_strlen($name)>160||!in_array($category,['apparel','jewelry','music','digital'],true)||!is_bool($digital)||!is_string($price)||preg_match('/\A\d{1,8}(?:\.\d{1,2})?\z/',$price)!==1||!is_bool($featured)||!is_string($description)||mb_strlen($description)>10000||!in_array($status,['draft','active','archived'],true)||!($media===null||(is_string($media)&&preg_match('/\A[A-Za-z0-9_-]{1,32}\z/',$media)))||!($stock===null||(is_int($stock)&&$stock>=0&&$stock<=2147483647))||($category==='digital'&&!$digital)||($category!=='digital'&&$digital)||($digital&&$stock!==null)) self::fail($request,'validation_failed',422);
        try{$product=AdminShop::saveProduct((int)$context['member']['id'],isset($parameters['id'])?self::id($parameters['id'],$request):null,['slug'=>$slug,'name'=>trim($name),'category'=>$category,'digital'=>$digital,'price'=>number_format((float)$price,2,'.',''),'mediaId'=>$media,'description'=>$description,'featured'=>$featured,'stockQuantity'=>$stock,'status'=>$status]);}
        catch(RuntimeException $e){self::runtimeError($request,$e);}
        Response::json(['data'=>$product],isset($parameters['id'])?200:201,$request->requestId);
    }

    public static function productStatus(Request $request,array $parameters=[]):never
    {
        $context=Guard::requireRole($request,self::ROLES);Csrf::assertValid($request,$context['session']);$body=self::body($request);
        if(array_keys($body)!==['status']||!is_string($body['status']))self::fail($request,'validation_failed',422);
        try{$product=AdminShop::setProductStatus((int)$context['member']['id'],self::id($parameters['id']??'',$request),$body['status']);}catch(RuntimeException $e){self::runtimeError($request,$e);}
        Response::json(['data'=>$product],200,$request->requestId);
    }

    public static function orders(Request $request):never
    {
        Guard::requireRole($request,self::ROLES);[$page,$perPage]=self::pagination($request);
        $payment=self::filter($request,'payment_status',['pending','paid','refunded','cancelled']);$fulfillment=self::filter($request,'fulfillment_status',['unfulfilled','processing','shipped','completed']);
        $result=AdminShop::orders($page,$perPage,$payment,$fulfillment);
        Response::json(['data'=>$result['items'],'meta'=>['page'=>$page,'perPage'=>$perPage,'total'=>$result['total']],],200,$request->requestId);
    }

    public static function order(Request $request,array $parameters=[]):never
    {
        Guard::requireRole($request,self::ROLES);
        $order=AdminShop::order(self::id($parameters['id']??'',$request));
        if($order===null) self::fail($request,'order_not_found',404);
        Response::json(['data'=>$order],200,$request->requestId);
    }

    public static function fulfillment(Request $request,array $parameters=[]):never
    {
        $context=Guard::requireRole($request,self::ROLES);Csrf::assertValid($request,$context['session']);$body=self::body($request);
        if(array_keys($body)!==['status']||!is_string($body['status']))self::fail($request,'validation_failed',422);
        try{$order=AdminShop::setFulfillment((int)$context['member']['id'],self::id($parameters['id']??'',$request),$body['status']);}catch(RuntimeException $e){self::runtimeError($request,$e);}
        Response::json(['data'=>$order],200,$request->requestId);
    }

    private static function body(Request $request):array
    {
        if($request->jsonError!==null)self::fail($request,'invalid_json',400);
        if(!is_array($request->json)||($request->json!==[]&&array_is_list($request->json)))self::fail($request,'validation_failed',422);
        return $request->json;
    }
    private static function pagination(Request $request):array
    {
        $page=self::integer($request->query['page']??null,1,1000000,1,$request);$per=self::integer($request->query['per_page']??null,1,100,20,$request);return[$page,$per];
    }
    private static function integer(mixed $v,int $min,int $max,int $default,Request $r):int
    {
        if($v===null)return $default;$n=filter_var($v,FILTER_VALIDATE_INT);if($n===false||$n<$min||$n>$max)self::fail($r,'validation_failed',422);return $n;
    }
    private static function filter(Request $r,string $key,array $allowed):?string
    {
        $v=$r->query[$key]??null;if($v===null||$v==='')return null;if(!is_string($v)||!in_array($v,$allowed,true))self::fail($r,'validation_failed',422);return $v;
    }
    private static function id(string $id,Request $r):string
    {
        if(preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D',$id)!==1)self::fail($r,'validation_failed',422);return $id;
    }
    private static function runtimeError(Request $r,RuntimeException $e):never
    {
        $code=$e->getMessage();$status=match($code){'product_not_found','order_not_found','media_not_found'=>404,'order_not_paid','fulfillment_transition_invalid','physical_item_required','product_slug_taken'=>409,default=>422};
        self::fail($r,$code,$status);
    }
    private static function fail(Request $r,string $code,int $status):never
    {
        $messages=['validation_failed'=>'The submitted shop data is invalid.','product_not_found'=>'The requested product was not found.','order_not_found'=>'The requested order was not found.','media_not_found'=>'The selected image was not found.','product_slug_taken'=>'This product slug is already in use.','order_not_paid'=>'Only paid orders can be prepared.','fulfillment_transition_invalid'=>'This fulfillment transition is not allowed.','physical_item_required'=>'Shipping is available only for orders with a physical item.'];
        Response::error($code,$messages[$code]??'The request could not be completed.',$status,[],$r->requestId);
    }
}
