<?php

declare(strict_types=1);

use App\Http\Request;
use App\Http\Response;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\CommentController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\ShopController;
use App\Http\Controllers\BillingController;
use App\Http\Controllers\NewsletterController;
use App\Http\Controllers\GalleryTaxonomyController;
use App\Http\Controllers\GalleryItemsController;
use App\Http\Controllers\PremiumContentController;
use App\Http\Controllers\AuthSessionController;
use App\Http\Controllers\AuthRegistrationController;
use App\Http\Controllers\AuthPasswordController;
use App\Http\Controllers\AdminBadgeController;
use App\Http\Controllers\AdminMemberController;
use App\Http\Controllers\AdminModerationController;
use App\Http\Controllers\AdminInvitationController;
use App\Http\Controllers\AdminAuditController;
use App\Http\Controllers\PostReadController;
use App\Http\Controllers\PostMutationController;
use App\Http\Controllers\PostCommentsController;
use App\Http\Controllers\MemberDirectoryController;
use App\Http\Controllers\MemberFavoriteController;
use App\Http\Controllers\MemberProfileController;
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
    ['POST', '/auth/login', [AuthSessionController::class, 'login']],
    ['POST', '/auth/logout', [AuthSessionController::class, 'logout']],
    ['GET', '/auth/me', [AuthSessionController::class, 'me']],
    ['GET', '/me/export', [AccountController::class, 'export']],
    ['DELETE', '/me', [AccountController::class, 'destroy']],
    ['POST', '/auth/invitation/verify', [AuthRegistrationController::class, 'verifyInvitation']],
    ['POST', '/auth/register', [AuthRegistrationController::class, 'register']],
    ['PATCH', '/auth/password', [AuthPasswordController::class, 'changePassword']],
    ['POST', '/auth/password/forgot', [AuthPasswordController::class, 'forgotPassword']],
    ['POST', '/auth/password/reset', [AuthPasswordController::class, 'resetPassword']],
    ['POST', '/media', [MediaController::class, 'store']],
    ['GET', '/media/{id}', [MediaController::class, 'show']],
    ['GET', '/members', [MemberDirectoryController::class, 'index']],
    ['GET', '/members/{id}', [MemberDirectoryController::class, 'show']],
    ['PUT', '/members/{id}/favorite', [MemberFavoriteController::class, 'favorite']],
    ['DELETE', '/members/{id}/favorite', [MemberFavoriteController::class, 'favorite']],
    ['PATCH', '/members/me', [MemberProfileController::class, 'updateMe']],
    ['GET', '/posts', [PostReadController::class, 'index']],
    ['POST', '/posts', [PostMutationController::class, 'store']],
    ['PATCH', '/posts/{id}/category', [PostMutationController::class, 'updateCategory']],
    ['PATCH', '/posts/{id}/framing', [PostMutationController::class, 'updateFraming']],
    ['GET', '/posts/{id}', [PostReadController::class, 'show']],
    ['DELETE', '/posts/{id}', [PostMutationController::class, 'destroy']],
    ['POST', '/posts/{id}/reactions', [PostMutationController::class, 'react']],
    ['DELETE', '/posts/{id}/reactions', [PostMutationController::class, 'react']],
    ['GET', '/posts/{id}/comments', [PostCommentsController::class, 'comments']],
    ['POST', '/posts/{id}/comments', [PostCommentsController::class, 'storeComment']],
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
    ['GET', '/newsletters', [NewsletterController::class, 'newsletters']],
    ['GET', '/newsletters/{id}', [NewsletterController::class, 'newsletter']],
    ['POST', '/newsletters', [NewsletterController::class, 'saveNewsletter']],
    ['PATCH', '/newsletters/{id}', [NewsletterController::class, 'saveNewsletter']],
    ['PUT', '/newsletters/subscription', [NewsletterController::class, 'subscribe']],
    ['DELETE', '/newsletters/subscription', [NewsletterController::class, 'unsubscribe']],
    ['GET', '/gallery/collections', [GalleryTaxonomyController::class, 'collections']],
    ['GET', '/gallery/taxonomy', [GalleryTaxonomyController::class, 'galleryTaxonomy']],
    ['POST', '/gallery/categories', [GalleryTaxonomyController::class, 'saveGalleryCategory']],
    ['DELETE', '/gallery/categories/{slug}', [GalleryTaxonomyController::class, 'deleteGalleryCategory']],
    ['POST', '/gallery/collections', [GalleryTaxonomyController::class, 'saveGalleryCollection']],
    ['DELETE', '/gallery/collections/{slug}', [GalleryTaxonomyController::class, 'deleteGalleryCollection']],
    ['PATCH', '/gallery/{id}/category', [GalleryTaxonomyController::class, 'updateGalleryCategory']],
    ['PATCH', '/gallery/{id}', [GalleryItemsController::class, 'updateSanctuaryItem']],
    ['GET', '/gallery', [GalleryItemsController::class, 'gallery']],
    ['GET', '/gallery/submissions', [GalleryItemsController::class, 'pendingGallery']],
    ['POST', '/gallery', [GalleryItemsController::class, 'createGalleryItem']],
    ['POST', '/gallery/{id}/moderation', [GalleryItemsController::class, 'moderateGallery']],
    ['DELETE', '/gallery/{id}', [GalleryItemsController::class, 'deleteGalleryItem']],
    ['GET', '/premium-items', [PremiumContentController::class, 'premiumItems']],
    ['GET', '/admin/premium-items', [PremiumContentController::class, 'manageablePremiumItems']],
    ['POST', '/admin/premium-items', [PremiumContentController::class, 'savePremiumItem']],
    ['PATCH', '/admin/premium-items/{id}', [PremiumContentController::class, 'savePremiumItem']],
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
    ['GET', '/admin/members', [AdminMemberController::class, 'members']],
    ['POST', '/admin/members', [AdminMemberController::class, 'createMember']],
    ['GET', '/admin/members/{id}', [AdminMemberController::class, 'member']],
    ['GET', '/admin/badges', [AdminBadgeController::class, 'badges']],
    ['GET', '/badges', [AdminBadgeController::class, 'badgeLabels']],
    ['GET', '/admin/badge-catalog', [AdminBadgeController::class, 'badgeCatalog']],
    ['POST', '/admin/badge-catalog', [AdminBadgeController::class, 'createBadge']],
    ['PATCH', '/admin/badge-catalog/{code}', [AdminBadgeController::class, 'updateBadge']],
    ['DELETE', '/admin/badge-catalog/{code}', [AdminBadgeController::class, 'deleteBadge']],
    ['PATCH', '/admin/members/{id}', [AdminMemberController::class, 'updateMember']],
    ['GET', '/admin/moderation/posts', [AdminModerationController::class, 'moderationPosts']],
    ['POST', '/admin/posts/{id}/moderate', [AdminModerationController::class, 'moderatePost']],
    ['GET', '/admin/moderation/comments', [AdminModerationController::class, 'moderationComments']],
    ['GET', '/admin/moderation/history', [AdminModerationController::class, 'moderationHistory']],
    ['POST', '/admin/comments/{id}/moderate', [AdminModerationController::class, 'moderateComment']],
    ['GET', '/admin/invitations', [AdminInvitationController::class, 'invitations']],
    ['POST', '/admin/invitations', [AdminInvitationController::class, 'createInvitation']],
    ['POST', '/admin/invitations/{id}/sent', [AdminInvitationController::class, 'markInvitationSent']],
    ['POST', '/admin/invitations/{id}/remind', [AdminInvitationController::class, 'markInvitationReminded']],
    ['DELETE', '/admin/invitations/{id}', [AdminInvitationController::class, 'revokeInvitation']],
    ['GET', '/admin/audit', [AdminAuditController::class, 'audit']],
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
