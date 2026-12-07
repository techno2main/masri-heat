import type { Invitation } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { fmtDateTime } from "@/lib/format";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function InvitationRow({
  invitation,
  lang,
  revoking,
  t,
  onMarkSent,
  onRemind,
  onRevoke,
}: {
  invitation: Invitation;
  lang: string;
  revoking: boolean;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  onMarkSent: (invitation: Invitation) => void;
  onRemind: (invitation: Invitation, link: string) => void;
  onRevoke: (invitation: Invitation) => void;
}) {
  const expired = invitation.expiresAt !== null && Date.parse(invitation.expiresAt) <= Date.now();
  const exhausted = invitation.remainingUses === 0;
  const status =
    invitation.activatedMembers.length > 0
      ? "activated"
      : invitation.revokedAt
        ? "revoked"
        : expired
          ? "expired"
          : exhausted
            ? "exhausted"
            : invitation.sentAt
              ? "sent"
              : "pending";
  const link = `${window.location.origin}/join?code=${encodeURIComponent(invitation.code)}`;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <code className="font-semibold tracking-wide">{invitation.code}</code>
        <p className="text-xs text-muted-foreground">
          {t("admin.invitationUses")}: {invitation.usesCount} / {invitation.maxUses ?? "∞"} ·{" "}
          {t("admin.invitationRemaining")}: {invitation.remainingUses ?? "∞"}
        </p>
        {invitation.recipientEmail && (
          <p className="text-xs text-muted-foreground">
            {t("admin.invitationRecipient")}: {invitation.recipientEmail}
          </p>
        )}
        {invitation.activatedMembers.map((member) => (
          <p key={member.id} className="text-xs text-muted-foreground">
            {t("admin.invitationActivated")}: {member.displayName} ·{" "}
            {fmtDateTime(member.activatedAt, lang)}
          </p>
        ))}
        {invitation.sentAt && (
          <p className="text-xs text-muted-foreground">
            {t("admin.invitationSentAt")}: {fmtDateTime(invitation.sentAt, lang)}
          </p>
        )}
        {invitation.reminderCount > 0 && (
          <p className="text-xs text-muted-foreground">
            {t("admin.invitationReminders", { n: invitation.reminderCount })}
            {invitation.lastRemindedAt ? ` · ${fmtDateTime(invitation.lastRemindedAt, lang)}` : ""}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {t("admin.invitationExpiresAt")}:{" "}
          {invitation.expiresAt ? fmtDateTime(invitation.expiresAt, lang) : t("admin.never")}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
          {t(`admin.invitationStatus.${status}` as TranslationKey)}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void navigator.clipboard
              .writeText(link)
              .then(() => toast.success(t("admin.invitationLinkCopied")))
              .catch(() => toast.error(t("error.server")))
          }
        >
          {t("admin.invitationCopyLink")}
        </Button>
        {!invitation.sentAt &&
          invitation.recipientEmail &&
          !invitation.revokedAt &&
          !expired &&
          !exhausted && (
            <Button
              size="sm"
              variant="outline"
              disabled={revoking}
              onClick={() => onMarkSent(invitation)}
            >
              {t("admin.invitationMarkSent")}
            </Button>
          )}
        {invitation.sentAt &&
          invitation.activatedMembers.length === 0 &&
          !invitation.revokedAt &&
          !expired &&
          !exhausted && (
            <Button
              size="sm"
              variant="outline"
              disabled={revoking}
              onClick={() => onRemind(invitation, link)}
            >
              {t("admin.invitationRemind")}
            </Button>
          )}
        {!invitation.revokedAt && (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            disabled={revoking}
            onClick={() => onRevoke(invitation)}
          >
            {revoking ? t("admin.loading") : t("admin.invitationRevoke")}
          </Button>
        )}
      </div>
    </li>
  );
}
