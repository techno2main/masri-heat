<?php

declare(strict_types=1);

use App\Http\Request;
use App\Http\Response;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\MemberController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\PostController;
use App\Http\Controllers\CommentController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\ContentController;
use App\Http\Controllers\ShopController;
use App\Http\Controllers\BillingController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\StatsController;
use App\Http\Controllers\AccountController;
use App\Http\Controllers\AdminShopController;
use App\Http\Controllers\AdminBillingController;

/**
 * Route table: [HTTP method, path pattern, handler, optional guard].
 * Handlers and guards receive the Request and an associative parameter array.
 * Session and CSRF checks for protected authentication routes live in AuthController/Guard.
 *
 * @return list<array{0: string, 1: string, 2: callable, 3?: ?callable}>
 */
return [
    [
        'GET',
        '/health',
        static function (Request $request, array $parameters): never {
            Response::json([
                'data' => [
                    'status' => 'ok',
                    'version' => 'v1',
                    'time' => gmdate('Y-m-d\\TH:i:s\\Z'),
                ],
            ], 200, $request->requestId);
        },
    ],
    ['POST', '/auth/login', [AuthController::class, 'login']],
    ['POST', '/auth/logout', [AuthController::class, 'logout']],
    ['GET', '/auth/me', [AuthController::class, 'me']],
    ['GET', '/me/export', [AccountController::class, 'export']],
    ['DELETE', '/me', [AccountController::class, 'destroy']],
    ['POST', '/auth/invitation/verify', [AuthController::class, 'verifyInvitation']],
    ['POST', '/auth/register', [AuthController::class, 'register']],
    ['PATCH', '/auth/password', [AuthController::class, 'changePassword']],
    ['POST', '/auth/password/forgot', [AuthController::class, 'forgotPassword']],
    ['POST', '/auth/password/reset', [AuthController::class, 'resetPassword']],
    ['POST', '/media', [MediaController::class, 'store']],
    ['GET', '/media/{id}', [MediaController::class, 'show']],
    ['GET', '/members', [MemberController::class, 'index']],
    ['GET', '/members/{id}', [MemberController::class, 'show']],
    ['PUT', '/members/{id}/favorite', [MemberController::class, 'favorite']],
    ['DELETE', '/members/{id}/favorite', [MemberController::class, 'favorite']],
    ['PATCH', '/members/me', [MemberController::class, 'updateMe']],
    ['GET', '/posts', [PostController::class, 'index']],
    ['POST', '/posts', [PostController::class, 'store']],
    ['PATCH', '/posts/{id}/category', [PostController::class, 'updateCategory']],
    ['PATCH', '/posts/{id}/framing', [PostController::class, 'updateFraming']],
    ['GET', '/posts/{id}', [PostController::class, 'show']],
    ['DELETE', '/posts/{id}', [PostController::class, 'destroy']],
    ['POST', '/posts/{id}/reactions', [PostController::class, 'react']],
    ['DELETE', '/posts/{id}/reactions', [PostController::class, 'react']],
    ['GET', '/posts/{id}/comments', [PostController::class, 'comments']],
    ['POST', '/posts/{id}/comments', [PostController::class, 'storeComment']],
    ['DELETE', '/comments/{id}', [CommentController::class, 'destroy']],
    ['GET', '/notifications', [NotificationController::class, 'index']],
    ['POST', '/notifications/{id}/read', [NotificationController::class, 'markRead']],
    ['POST', '/notifications/read-all', [NotificationController::class, 'markAllRead']],
    ['GET', '/events', [CommunityController::class, 'events']],
    ['PUT', '/events/{id}/rsvp', [CommunityController::class, 'rsvp']],
    ['DELETE', '/events/{id}/rsvp', [CommunityController::class, 'rsvp']],
    ['POST', '/events', [CommunityController::class, 'saveEvent']],
    ['PATCH', '/events/{id}', [CommunityController::class, 'saveEvent']],
    ['DELETE', '/events/{id}', [CommunityController::class, 'cancelEvent']],
    ['GET', '/polls', [CommunityController::class, 'polls']],
    ['POST', '/polls/{id}/votes', [CommunityController::class, 'vote']],
    ['POST', '/polls', [CommunityController::class, 'savePoll']],
    ['PATCH', '/polls/{id}', [CommunityController::class, 'savePoll']],
    ['DELETE', '/polls/{id}', [CommunityController::class, 'deletePoll']],
    ['GET', '/newsletters', [ContentController::class, 'newsletters']],
    ['GET', '/newsletters/{id}', [ContentController::class, 'newsletter']],
    ['POST', '/newsletters', [ContentController::class, 'saveNewsletter']],
    ['PATCH', '/newsletters/{id}', [ContentController::class, 'saveNewsletter']],
    ['PUT', '/newsletters/subscription', [ContentController::class, 'subscribe']],
    ['DELETE', '/newsletters/subscription', [ContentController::class, 'unsubscribe']],
    ['GET', '/gallery/collections', [ContentController::class, 'collections']],
    ['GET', '/gallery/taxonomy', [ContentController::class, 'galleryTaxonomy']],
    ['POST', '/gallery/categories', [ContentController::class, 'saveGalleryCategory']],
    ['DELETE', '/gallery/categories/{slug}', [ContentController::class, 'deleteGalleryCategory']],
    ['POST', '/gallery/collections', [ContentController::class, 'saveGalleryCollection']],
    ['DELETE', '/gallery/collections/{slug}', [ContentController::class, 'deleteGalleryCollection']],
    ['PATCH', '/gallery/{id}/category', [ContentController::class, 'updateGalleryCategory']],
    ['PATCH', '/gallery/{id}', [ContentController::class, 'updateSanctuaryItem']],
    ['GET', '/gallery', [ContentController::class, 'gallery']],
    ['GET', '/gallery/submissions', [ContentController::class, 'pendingGallery']],
    ['POST', '/gallery', [ContentController::class, 'createGalleryItem']],
    ['POST', '/gallery/{id}/moderation', [ContentController::class, 'moderateGallery']],
    ['DELETE', '/gallery/{id}', [ContentController::class, 'deleteGalleryItem']],
    ['GET', '/premium-items', [ContentController::class, 'premiumItems']],
    ['GET', '/admin/premium-items', [ContentController::class, 'manageablePremiumItems']],
    ['POST', '/admin/premium-items', [ContentController::class, 'savePremiumItem']],
    ['PATCH', '/admin/premium-items/{id}', [ContentController::class, 'savePremiumItem']],
    ['GET', '/products', [ShopController::class, 'products']],
    ['GET', '/products/{id}', [ShopController::class, 'product']],
    ['GET', '/cart', [ShopController::class, 'cart']],
    ['POST', '/cart/items', [ShopController::class, 'addCartItem']],
    ['PATCH', '/cart/items/{id}', [ShopController::class, 'updateCartItem']],
    ['DELETE', '/cart/items/{id}', [ShopController::class, 'deleteCartItem']],
    ['DELETE', '/cart', [ShopController::class, 'clearCart']],
    ['POST', '/checkout', [ShopController::class, 'checkout']],
    ['GET', '/orders', [ShopController::class, 'orders']],
    ['GET', '/orders/{id}', [ShopController::class, 'order']],
    ['GET', '/plans', [BillingController::class, 'plans']],
    ['POST', '/subscriptions', [BillingController::class, 'subscribe']],
    ['GET', '/subscriptions/me', [BillingController::class, 'current']],
    ['DELETE', '/subscriptions/me', [BillingController::class, 'cancel']],
    ['GET', '/purchases', [BillingController::class, 'purchases']],
    ['GET', '/admin/members', [AdminController::class, 'members']],
    ['POST', '/admin/members', [AdminController::class, 'createMember']],
    ['GET', '/admin/members/{id}', [AdminController::class, 'member']],
    ['GET', '/admin/badges', [AdminController::class, 'badges']],
    ['GET', '/badges', [AdminController::class, 'badgeLabels']],
    ['GET', '/admin/badge-catalog', [AdminController::class, 'badgeCatalog']],
    ['POST', '/admin/badge-catalog', [AdminController::class, 'createBadge']],
    ['PATCH', '/admin/badge-catalog/{code}', [AdminController::class, 'updateBadge']],
    ['DELETE', '/admin/badge-catalog/{code}', [AdminController::class, 'deleteBadge']],
    ['PATCH', '/admin/members/{id}', [AdminController::class, 'updateMember']],
    ['GET', '/admin/moderation/posts', [AdminController::class, 'moderationPosts']],
    ['POST', '/admin/posts/{id}/moderate', [AdminController::class, 'moderatePost']],
    ['GET', '/admin/moderation/comments', [AdminController::class, 'moderationComments']],
    ['GET', '/admin/moderation/history', [AdminController::class, 'moderationHistory']],
    ['POST', '/admin/comments/{id}/moderate', [AdminController::class, 'moderateComment']],
    ['GET', '/admin/invitations', [AdminController::class, 'invitations']],
    ['POST', '/admin/invitations', [AdminController::class, 'createInvitation']],
    ['POST', '/admin/invitations/{id}/sent', [AdminController::class, 'markInvitationSent']],
    ['POST', '/admin/invitations/{id}/remind', [AdminController::class, 'markInvitationReminded']],
    ['DELETE', '/admin/invitations/{id}', [AdminController::class, 'revokeInvitation']],
    ['GET', '/admin/audit', [AdminController::class, 'audit']],
    ['GET', '/admin/stats', [StatsController::class, 'admin']],
    ['PATCH', '/admin/home-tabs', [StatsController::class, 'saveHomeTabs']],
    ['GET', '/admin/products', [AdminShopController::class, 'products']],
    ['POST', '/admin/products', [AdminShopController::class, 'saveProduct']],
    ['PATCH', '/admin/products/{id}', [AdminShopController::class, 'saveProduct']],
    ['PATCH', '/admin/products/{id}/status', [AdminShopController::class, 'productStatus']],
    ['GET', '/admin/orders', [AdminShopController::class, 'orders']],
    ['GET', '/admin/orders/{id}', [AdminShopController::class, 'order']],
    ['PATCH', '/admin/orders/{id}/fulfillment', [AdminShopController::class, 'fulfillment']],
    ['GET', '/admin/plans', [AdminBillingController::class, 'plans']],
    ['PATCH', '/admin/plans/{id}', [AdminBillingController::class, 'updatePlan']],
    ['GET', '/stats', [StatsController::class, 'stats']],
    ['GET', '/home', [StatsController::class, 'home']],
    ['GET', '/announcements', [CommunityController::class, 'announcements']],
    ['POST', '/announcements', [CommunityController::class, 'saveAnnouncement']],
    ['PATCH', '/announcements/{id}', [CommunityController::class, 'saveAnnouncement']],
    ['DELETE', '/announcements/{id}', [CommunityController::class, 'archiveAnnouncement']],
];
