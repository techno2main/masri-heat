<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Auth\Passwords;
use App\Auth\Sessions;
use App\Db\Connection;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use PDO;

final class AccountController
{
    /** @param array<string, string> $parameters */
    public static function export(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        $pdo = Connection::pdo();
        $memberId = (int) $context['member']['id'];
        $data = [
            'exportedAt' => gmdate('Y-m-d\TH:i:s\Z'),
            'profile' => self::rows($pdo, 'SELECT public_id, email, display_name, username, gender, bio, country, locale, role, joined_at, email_verified_at, created_at FROM members WHERE id = :member', $memberId),
            'posts' => self::rows($pdo, 'SELECT public_id, category, body, status, created_at, updated_at, removed_at FROM posts WHERE author_id = :member ORDER BY created_at', $memberId),
            'comments' => self::rows($pdo, 'SELECT public_id, post_id, body, status, created_at, removed_at FROM comments WHERE author_id = :member ORDER BY created_at', $memberId),
            'reactions' => self::rows($pdo, 'SELECT post_id, created_at FROM post_reactions WHERE member_id = :member ORDER BY created_at', $memberId),
            'eventRsvps' => self::rows($pdo, 'SELECT event_id, status, created_at, updated_at FROM event_rsvps WHERE member_id = :member ORDER BY created_at', $memberId),
            'pollVotes' => self::rows($pdo, 'SELECT poll_id, option_id, created_at FROM poll_votes WHERE member_id = :member ORDER BY created_at', $memberId),
            'galleryItems' => self::rows($pdo, 'SELECT public_id, title, media_type, category, tool, description, status, created_at, published_at FROM gallery_items WHERE creator_id = :member ORDER BY created_at', $memberId),
            'media' => self::rows($pdo, 'SELECT public_id, mime_type, byte_size, width, height, created_at FROM media_assets WHERE owner_id = :member ORDER BY created_at', $memberId),
            'newsletterSubscriptions' => self::rows($pdo, 'SELECT source, subscribed_at, unsubscribed_at FROM newsletter_subscriptions WHERE member_id = :member', $memberId),
            'notifications' => self::rows($pdo, 'SELECT kind, message, link, read_at, created_at FROM notifications WHERE member_id = :member ORDER BY created_at', $memberId),
            'orders' => self::rows($pdo, 'SELECT public_id, status, subtotal, total, currency, placed_at, paid_at, created_at FROM orders WHERE member_id = :member ORDER BY placed_at', $memberId),
            'orderItems' => self::rows($pdo, 'SELECT oi.product_name, oi.unit_price, oi.quantity, oi.is_digital, o.public_id AS order_id FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.member_id = :member ORDER BY o.placed_at', $memberId),
            'payments' => self::rows($pdo, 'SELECT p.amount, p.currency, p.status, p.paid_at, p.created_at FROM payments p LEFT JOIN orders o ON o.id = p.order_id LEFT JOIN subscriptions s ON s.id = p.subscription_id WHERE o.member_id = :member_order OR s.member_id = :member_subscription ORDER BY p.created_at', ['member_order' => $memberId, 'member_subscription' => $memberId]),
            'purchases' => self::rows($pdo, 'SELECT public_id, kind, label, amount, currency, occurred_on, created_at FROM purchases WHERE member_id = :member ORDER BY occurred_on', $memberId),
            'subscriptions' => self::rows($pdo, 'SELECT s.public_id, s.status, s.started_at, s.current_period_end, s.cancel_at_period_end, s.cancelled_at, s.provider, s.amount_at_start, s.currency_at_start, p.code AS plan FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id WHERE s.member_id = :member ORDER BY s.started_at', $memberId),
        ];

        Response::json(['data' => $data], 200, $request->requestId, [
            'Content-Disposition' => 'attachment; filename="masri-heat-account-export.json"',
        ]);
    }

    /** @param array<string, string> $parameters */
    public static function destroy(Request $request, array $parameters = []): never
    {
        $context = Guard::requireActiveMember($request);
        Csrf::assertValid($request, $context['session']);
        $body = $request->json;
        if ($request->jsonError !== null || !is_array($body) || !is_string($body['password'] ?? null)) {
            Response::error('validation_failed', 'Password confirmation is required.', 422, [], $request->requestId);
        }

        $memberId = (int) $context['member']['id'];
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare('SELECT email, password_hash FROM members WHERE id = :member FOR UPDATE');
            $query->execute(['member' => $memberId]);
            $account = $query->fetch();
            if (!is_array($account) || !Passwords::verify($body['password'], (string) $account['password_hash'])) {
                $pdo->rollBack();
                Response::error('password_invalid', 'The password confirmation is incorrect.', 403, [], $request->requestId);
            }

            $rsvps = $pdo->prepare("SELECT event_id, COUNT(*) AS amount FROM event_rsvps WHERE member_id = :member AND status = 'going' GROUP BY event_id");
            $rsvps->execute(['member' => $memberId]);
            foreach ($rsvps->fetchAll() as $rsvp) {
                $update = $pdo->prepare('UPDATE events SET attendees_count = GREATEST(attendees_count - :amount, 0) WHERE id = :event');
                $update->execute(['amount' => (int) $rsvp['amount'], 'event' => (int) $rsvp['event_id']]);
            }
            $votes = $pdo->prepare('SELECT option_id, COUNT(*) AS amount FROM poll_votes WHERE member_id = :member GROUP BY option_id');
            $votes->execute(['member' => $memberId]);
            foreach ($votes->fetchAll() as $vote) {
                $update = $pdo->prepare('UPDATE poll_options SET votes_count = GREATEST(votes_count - :amount, 0) WHERE id = :option');
                $update->execute(['amount' => (int) $vote['amount'], 'option' => (int) $vote['option_id']]);
            }

            $media = $pdo->prepare(
                'SELECT storage_path FROM media_assets m WHERE owner_id = :member '
                . 'AND NOT EXISTS (SELECT 1 FROM newsletter_blocks b WHERE b.media_id = m.id)',
            );
            $media->execute(['member' => $memberId]);
            $mediaPaths = array_column($media->fetchAll(), 'storage_path');
            $reactionPosts = $pdo->prepare('SELECT post_id FROM post_reactions WHERE member_id = :member');
            $reactionPosts->execute(['member' => $memberId]);
            $reactionPostIds = array_column($reactionPosts->fetchAll(), 'post_id');
            $pdo->prepare(
                'UPDATE media_assets m SET owner_id = NULL WHERE owner_id = :member '
                . 'AND EXISTS (SELECT 1 FROM newsletter_blocks b WHERE b.media_id = m.id)',
            )->execute(['member' => $memberId]);
            foreach (['post_reactions', 'event_rsvps', 'poll_votes', 'newsletter_subscriptions', 'carts', 'password_resets', 'notifications'] as $table) {
                $pdo->prepare('DELETE FROM ' . $table . ' WHERE member_id = :member')->execute(['member' => $memberId]);
            }
            foreach ($reactionPostIds as $postId) {
                $pdo->prepare('UPDATE posts SET reactions_count = (SELECT COUNT(*) FROM post_reactions WHERE post_id = :post) WHERE id = :id')
                    ->execute(['post' => (int) $postId, 'id' => (int) $postId]);
            }
            $pdo->prepare('DELETE FROM login_attempts WHERE email = :email')->execute(['email' => $account['email']]);
            $pdo->prepare("UPDATE subscriptions SET status = 'cancelled', cancelled_at = UTC_TIMESTAMP(), cancel_at_period_end = 0 WHERE member_id = :member AND status IN ('active', 'past_due')")->execute(['member' => $memberId]);
            $pdo->prepare(
                'DELETE FROM media_assets WHERE owner_id = :member '
                . 'AND id NOT IN (SELECT media_id FROM newsletter_blocks WHERE media_id IS NOT NULL)',
            )->execute(['member' => $memberId]);
            $pdo->prepare(
                "UPDATE members SET public_id = :public_id, email = :email, password_hash = :password_hash, "
                . "display_name = 'Compte supprimé', username = :username, gender = NULL, bio = '', country = '', "
                . "role = 'member', status = 'removed', is_official = 0, hue = 0, avatar_url = NULL, cover_url = '', "
                . 'email_verified_at = NULL, last_seen_at = NULL WHERE id = :member',
            )->execute([
                'public_id' => bin2hex(random_bytes(16)),
                'email' => 'deleted-' . bin2hex(random_bytes(24)) . '@deleted.invalid',
                'password_hash' => Passwords::hash(bin2hex(random_bytes(32))),
                'username' => 'deleted-' . bin2hex(random_bytes(12)),
                'member' => $memberId,
            ]);
            $pdo->prepare('UPDATE member_sessions SET revoked_at = UTC_TIMESTAMP() WHERE member_id = :member AND revoked_at IS NULL')
                ->execute(['member' => $memberId]);
            $pdo->commit();
        } catch (\Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        Sessions::clearCookie();
        foreach ($mediaPaths as $relativePath) {
            if (is_string($relativePath)) {
                try {
                    @unlink(\App\Media\Storage::resolve($relativePath));
                } catch (\Throwable) {
                    // Maintenance can retry removal when a private file is unavailable.
                }
            }
        }
        Response::noContent($request->requestId);
    }

    /** @return list<array<string, mixed>> */
    private static function rows(PDO $pdo, string $sql, int|array $memberId): array
    {
        $statement = $pdo->prepare($sql);
        $statement->execute(is_array($memberId) ? $memberId : ['member' => $memberId]);
        return $statement->fetchAll();
    }
}
