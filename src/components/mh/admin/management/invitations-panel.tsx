import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { api, apiErrorText } from "@/lib/api/client";
import { Invitation } from "@/data/types";
import { TranslationKey } from "@/i18n/en";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { Button } from "@/components/ui/button";
import { InvitationCreateForm } from "@/components/mh/admin/management/invitation-create-form";
import { InvitationRow } from "@/components/mh/admin/management/invitation-row";

export function InvitationsPanel({
  t,
  lang,
}: {
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  lang: string;
}) {
  const confirm = useConfirmAction();
  const perPage = 10;
  const [page, setPage] = useState(1);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const result = await api.getPage<Invitation>(
        `/admin/invitations?page=${page}&per_page=${perPage}`,
      );
      setInvitations(result.data);
      setTotalPages(Number(result.meta?.["totalPages"] ?? 1));
    } catch (error) {
      setLoadFailed(true);
      toast.error(apiErrorText(t, error));
    } finally {
      setLoading(false);
    }
  }, [page, t]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const createInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!(await confirm())) return;
    setCreating(true);
    try {
      const created = await api.post<Invitation>("/admin/invitations", {
        code: code.trim() || undefined,
        recipientEmail: recipientEmail.trim() || null,
        maxUses: recipientEmail.trim() ? 1 : maxUses ? Number(maxUses) : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setCode("");
      setRecipientEmail("");
      setMaxUses("");
      setExpiresAt("");
      if (page !== 1) setPage(1);
      else await loadInvitations();
      toast.success(`${t("admin.invitationCreated")} ${created.code}`);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setCreating(false);
    }
  };

  const revokeInvitation = async (invitation: Invitation) => {
    if (
      !(await confirm({
        description: t("admin.confirmRevokeInvitation"),
        destructive: true,
      }))
    )
      return;
    setRevokingId(invitation.id);
    try {
      await api.delete(`/admin/invitations/${invitation.id}`);
      if (page > 1 && invitations.length === 1) setPage((current) => current - 1);
      else await loadInvitations();
      toast.success(t("admin.invitationRevoked"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setRevokingId(null);
    }
  };

  const markInvitationSent = async (invitation: Invitation) => {
    if (!(await confirm({ description: t("admin.invitationConfirmSent") }))) return;
    setRevokingId(invitation.id);
    try {
      await api.post(`/admin/invitations/${invitation.id}/sent`);
      await loadInvitations();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setRevokingId(null);
    }
  };

  const prepareInvitationReminder = async (invitation: Invitation, link: string) => {
    try {
      await navigator.clipboard.writeText(t("admin.invitationReminderText", { link }));
      if (!(await confirm({ description: t("admin.invitationConfirmReminded") }))) return;
      setRevokingId(invitation.id);
      await api.post(`/admin/invitations/${invitation.id}/remind`);
      await loadInvitations();
      toast.success(t("admin.invitationReminderCopied"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <InvitationCreateForm
        t={t}
        recipientEmail={recipientEmail}
        code={code}
        maxUses={maxUses}
        expiresAt={expiresAt}
        creating={creating}
        onRecipientChange={setRecipientEmail}
        onCodeChange={setCode}
        onMaxUsesChange={setMaxUses}
        onExpiresAtChange={setExpiresAt}
        onSubmit={(event) => void createInvitation(event)}
      />

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("admin.loading")}</p>
      ) : loadFailed ? (
        <p className="rounded-xl border border-destructive/40 p-8 text-center text-sm text-destructive">
          {t("error.server")}
        </p>
      ) : invitations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {t("admin.noInvitations")}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {invitations.map((invitation) => (
            <InvitationRow
              key={invitation.id}
              invitation={invitation}
              lang={lang}
              revoking={revokingId === invitation.id}
              t={t}
              onMarkSent={(item) => void markInvitationSent(item)}
              onRemind={(item, link) => void prepareInvitationReminder(item, link)}
              onRevoke={(item) => void revokeInvitation(item)}
            />
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page <= 1}
          onClick={() => setPage((current) => current - 1)}
        >
          {t("common.previous")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("common.page")} {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page >= totalPages}
          onClick={() => setPage((current) => current + 1)}
        >
          {t("common.next")}
        </Button>
      </div>
    </div>
  );
}
