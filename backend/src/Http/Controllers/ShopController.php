<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Shop;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use RuntimeException;

final class ShopController
{
    public static function products(Request $request, array $parameters = []): never
    {
        $category = $request->query['category'] ?? null;
        if ($category !== null && (!is_string($category) || !in_array($category, ['apparel', 'jewelry', 'music', 'digital'], true))) {
            Response::error('validation_failed', 'The category filter is invalid.', 422, [], $request->requestId);
        }
        $featured = null;
        if (array_key_exists('featured', $request->query)) {
            $value = $request->query['featured'];
            if (!in_array((string) $value, ['0', '1'], true)) Response::error('validation_failed', 'The featured filter must be 0 or 1.', 422, [], $request->requestId);
            $featured = (string) $value === '1';
        }
        Response::json(['data' => Shop::products($category, $featured)], 200, $request->requestId);
    }

    public static function product(Request $request, array $parameters = []): never
    {
        $id = self::id($parameters['id'] ?? '');
        $product = Shop::product($id);
        if ($product === null) Response::error('product_not_found', 'The requested product was not found.', 404, [], $request->requestId);
        Response::json(['data' => $product], 200, $request->requestId);
    }

    public static function cart(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Response::json(['data' => Shop::cart((int) $context['member']['id'])], 200, $request->requestId);
    }

    public static function addCartItem(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request);
        if (array_diff(array_keys($body), ['productId', 'quantity']) !== []) Response::error('validation_failed', 'The request contains unsupported fields.', 422, [], $request->requestId);
        $productId = is_string($body['productId'] ?? null) ? self::id($body['productId']) : '';
        $quantity = $body['quantity'] ?? null;
        if ($productId === '' || !is_int($quantity) || $quantity < 1 || $quantity > 99) {
            Response::error('validation_failed', 'A productId and quantity from 1 to 99 are required.', 422, [], $request->requestId);
        }
        if (!Shop::setCartItem((int) $context['member']['id'], $productId, $quantity)) {
            Response::error('product_not_found', 'The requested product is unavailable.', 404, [], $request->requestId);
        }
        Response::json(['data' => Shop::cart((int) $context['member']['id'])], 200, $request->requestId);
    }

    public static function updateCartItem(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $productId = self::id($parameters['id'] ?? '');
        $body = self::body($request);
        if (array_diff(array_keys($body), ['quantity']) !== []) Response::error('validation_failed', 'The request contains unsupported fields.', 422, [], $request->requestId);
        $quantity = $body['quantity'] ?? null;
        if (!is_int($quantity) || $quantity < 1 || $quantity > 99) Response::error('validation_failed', 'Quantity must be from 1 to 99.', 422, [], $request->requestId);
        if (!Shop::setCartItem((int) $context['member']['id'], $productId, $quantity)) Response::error('cart_item_not_found', 'The requested cart item was not found.', 404, [], $request->requestId);
        Response::json(['data' => Shop::cart((int) $context['member']['id'])], 200, $request->requestId);
    }

    public static function deleteCartItem(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $id = self::id($parameters['id'] ?? '');
        if (!Shop::removeCartItem((int) $context['member']['id'], $id)) Response::error('cart_item_not_found', 'The requested cart item was not found.', 404, [], $request->requestId);
        Response::json(['data' => Shop::cart((int) $context['member']['id'])], 200, $request->requestId);
    }

    public static function clearCart(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        Shop::clearCart((int) $context['member']['id']);
        Response::noContent($request->requestId);
    }

    public static function checkout(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = self::body($request);
        if ($body !== []) Response::error('validation_failed', 'Checkout does not accept client supplied prices or line items.', 422, [], $request->requestId);
        $key = $request->headers['idempotency-key'] ?? '';
        if (preg_match('/\A[A-Za-z0-9._:-]{8,120}\z/D', $key) !== 1) Response::error('idempotency_key_required', 'A valid Idempotency-Key header is required.', 422, [], $request->requestId);
        try {
            Response::json(['data' => Shop::checkout((int) $context['member']['id'], $key)], 201, $request->requestId);
        } catch (RuntimeException $exception) {
            $code = $exception->getMessage();
            if ($code === 'cart_empty') Response::error($code, 'The cart is empty.', 409, [], $request->requestId);
            if ($code === 'out_of_stock') Response::error($code, 'One or more products no longer have enough stock.', 409, [], $request->requestId);
            if ($code === 'mixed_currency') Response::error($code, 'Products in the cart must use the same currency.', 409, [], $request->requestId);
            throw $exception;
        }
    }

    public static function orders(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        [$page, $perPage] = self::pagination($request);
        $admin = $context['member']['role'] === 'admin';
        Response::json(['data' => Shop::orders((int) $context['member']['id'], $admin, $page, $perPage), 'meta' => ['page' => $page, 'perPage' => $perPage]], 200, $request->requestId);
    }

    public static function order(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $order = Shop::orderForMember((int) $context['member']['id'], $context['member']['role'] === 'admin', self::id($parameters['id'] ?? ''));
        if ($order === null) Response::error('order_not_found', 'The requested order was not found.', 404, [], $request->requestId);
        Response::json(['data' => $order], 200, $request->requestId);
    }

    private static function body(Request $request): array
    {
        if ($request->jsonError !== null) Response::error('invalid_json', 'The request body must contain valid JSON.', 400, [], $request->requestId);
        if (!is_array($request->json) || ($request->json !== [] && array_is_list($request->json))) Response::error('validation_failed', 'A JSON object is required.', 422, [], $request->requestId);
        return $request->json;
    }

    private static function id(string $id): string
    {
        return preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,31}\z/D', $id) === 1 ? $id : '';
    }

    private static function pagination(Request $request): array
    {
        $page = self::integer($request->query['page'] ?? null, 1, 1000000, 1, $request);
        $perPage = self::integer($request->query['per_page'] ?? null, 1, 50, 20, $request);
        return [$page, $perPage];
    }

    private static function integer(mixed $value, int $min, int $max, int $default, Request $request): int
    {
        if ($value === null) return $default;
        $parsed = filter_var($value, FILTER_VALIDATE_INT);
        if ($parsed === false || $parsed < $min || $parsed > $max) Response::error('validation_failed', 'A pagination value is out of range.', 422, [], $request->requestId);
        return $parsed;
    }
}
