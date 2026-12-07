import type { FormEvent } from "react";
import type { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function InvitationCreateForm({
  t,
  recipientEmail,
  code,
  maxUses,
  expiresAt,
  creating,
  onRecipientChange,
  onCodeChange,
  onMaxUsesChange,
  onExpiresAtChange,
  onSubmit,
}: {
  t: (key: TranslationKey) => string;
  recipientEmail: string;
  code: string;
  maxUses: string;
  expiresAt: string;
  creating: boolean;
  onRecipientChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onMaxUsesChange: (value: string) => void;
  onExpiresAtChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form
      className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
      onSubmit={onSubmit}
    >
      <div>
        <Label htmlFor="invitation-recipient-email">{t("admin.invitationRecipient")}</Label>
        <Input
          id="invitation-recipient-email"
          type="email"
          maxLength={190}
          value={recipientEmail}
          placeholder={t("admin.invitationRecipientPlaceholder")}
          onChange={(event) => onRecipientChange(event.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="invitation-code">{t("admin.invitationCode")}</Label>
        <Input
          id="invitation-code"
          value={code}
          maxLength={17}
          pattern="[A-Za-z0-9]{4,8}(-[A-Za-z0-9]{4,8})?"
          placeholder={t("admin.invitationCodePlaceholder")}
          onChange={(event) => onCodeChange(event.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="invitation-max-uses">{t("admin.invitationMaxUses")}</Label>
        <Input
          id="invitation-max-uses"
          type="number"
          min={1}
          max={65535}
          step={1}
          value={maxUses}
          disabled={Boolean(recipientEmail.trim())}
          placeholder={recipientEmail.trim() ? "1" : t("admin.invitationUnlimited")}
          onChange={(event) => onMaxUsesChange(event.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="invitation-expires-at">{t("admin.invitationExpiresAt")}</Label>
        <Input
          id="invitation-expires-at"
          type="datetime-local"
          value={expiresAt}
          onChange={(event) => onExpiresAtChange(event.target.value)}
        />
      </div>
      <Button type="submit" className="bg-gold sm:col-span-2 sm:w-fit" disabled={creating}>
        {creating ? t("admin.invitationCreating") : t("admin.invitationCreate")}
      </Button>
      <p className="text-xs text-muted-foreground sm:col-span-2">
        {t("admin.invitationManualEmail")}
      </p>
    </form>
  );
}
