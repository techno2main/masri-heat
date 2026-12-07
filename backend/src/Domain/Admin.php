<?php

declare(strict_types=1);

namespace App\Domain;

use App\Auth\Passwords;
use App\Auth\Sessions;
use App\Db\Connection;
use App\Support\Ulid;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;
use Throwable;

final class Admin
{
    use \App\Domain\AdminMemberProvisioning,
        \App\Domain\AdminMemberDirectory,
        \App\Domain\AdminMemberEditing,
        \App\Domain\AdminBadgeAdministration,
        \App\Domain\AdminModerationQueues,
        \App\Domain\AdminModerationActions,
        \App\Domain\AdminInvitationAdministration,
        \App\Domain\AdminAuditLog;

    private const PREMIUM_DETAILS = '(SELECT MAX(s.current_period_end) FROM subscriptions s WHERE s.member_id=m.id AND s.status IN ("active","past_due") AND s.current_period_end > UTC_TIMESTAMP()) AS paid_until, '
        . '(m.role="premium" AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.member_id=m.id) '
        . 'AND COALESCE((SELECT o.prior_role FROM member_premium_overrides o WHERE o.member_id=m.id),m.role)="premium") AS legacy_premium, ';






























}
