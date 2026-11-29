<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use PDO;
use Throwable;

final class Reactions
{
    /** @return array{reactions: int, reacted: bool}|null */
    public static function set(string $postPublicId, int $memberId, bool $reacted): ?array
    {
        $pdo = Connection::pdo();
        $pdo->beginTransaction();
        try {
            $post = $pdo->prepare(
                "SELECT id FROM posts WHERE public_id = :public_id AND status = 'published' FOR UPDATE",
            );
            $post->execute(['public_id' => $postPublicId]);
            $postId = $post->fetchColumn();
            if ($postId === false) {
                $pdo->rollBack();
                return null;
            }
            $postId = (int) $postId;

            if ($reacted) {
                $statement = $pdo->prepare(
                    'INSERT IGNORE INTO post_reactions (post_id, member_id) VALUES (:post_id, :member_id)',
                );
                $statement->execute(['post_id' => $postId, 'member_id' => $memberId]);
                if ($statement->rowCount() === 1) {
                    Notifications::postReacted($postId, $memberId);
                }
            } else {
                $statement = $pdo->prepare(
                    'DELETE FROM post_reactions WHERE post_id = :post_id AND member_id = :member_id',
                );
                $statement->execute(['post_id' => $postId, 'member_id' => $memberId]);
            }

            $count = $pdo->prepare('SELECT COUNT(*) FROM post_reactions WHERE post_id = :post_id');
            $count->execute(['post_id' => $postId]);
            $reactionCount = (int) $count->fetchColumn();
            $update = $pdo->prepare('UPDATE posts SET reactions_count = :count WHERE id = :post_id');
            $update->execute(['count' => $reactionCount, 'post_id' => $postId]);
            $pdo->commit();

            return ['reactions' => $reactionCount, 'reacted' => $reacted];
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
    }
}
