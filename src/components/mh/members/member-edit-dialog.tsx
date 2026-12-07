import { useEffect, useState } from "react";
import { MemberEditFields } from "./member-edit-fields";
import { toast } from "sonner";
import type { Member } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { api, apiErrorText } from "@/lib/api/client";
import { useStore } from "@/lib/store-context";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { badgeLabel } from "@/lib/badges";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type AdminMember = Member & {
  status: "active" | "suspended" | "removed";
  premiumOverride: boolean;
  premiumSubscription: boolean;
  premiumUntil: string | null;
  legacyPremium: boolean;
};

type MemberEditDialogProps = {
  member: AdminMember;
  badgeCatalog: string[];
  actorRole: "admin" | "ellene";
  staffSelf?: boolean;
  mode: "profile" | "admin";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (member: AdminMember) => void;
};

export type EditableRole = "member" | "premium" | "admin" | "ellene";

export function MemberEditDialog({
  member,
  badgeCatalog,
  actorRole,
  staffSelf = false,
  mode,
  open,
  onOpenChange,
  onSaved,
}: MemberEditDialogProps) {
  const { t, lang, badgeLabels } = useStore((store) => ({
    t: store.t,
    lang: store.state.lang,
    badgeLabels: store.state.badgeCatalog,
  }));
  const confirm = useConfirmAction();
  const [badges, setBadges] = useState(member.badges);
  const [role, setRole] = useState<EditableRole>(member.role);
  const [status, setStatus] = useState(member.status);
  const [premiumOverride, setPremiumOverride] = useState(member.premiumOverride);
  const [saving, setSaving] = useState(false);
  const adminMode = mode === "admin";
  const isElleneActor = actorRole === "ellene";
  const staffTarget = member.role === "admin" || member.role === "ellene";
  const paidUntil =
    member.premiumUntil && Date.parse(member.premiumUntil) > Date.now()
      ? new Intl.DateTimeFormat(lang, {
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "UTC",
          timeZoneName: "short",
        }).format(new Date(member.premiumUntil))
      : null;
  const subscriptionText = paidUntil
    ? t("admin.paidUntil", { date: paidUntil })
    : t("admin.noPaidPeriod");
  const withdrawalText = paidUntil
    ? t("admin.keepPaid", { date: paidUntil })
    : t(member.legacyPremium ? "admin.keepLegacy" : "admin.backToMember");
  const roleCanBeMember = !isElleneActor && !member.premiumSubscription && !member.premiumOverride;
  const roleChanged = role !== member.role && (role === "member" || role === "admin");

  useEffect(() => {
    setBadges(member.badges);
    setRole(member.role);
    setStatus(member.status);
    setPremiumOverride(member.premiumOverride);
  }, [member]);

  const save = async () => {
    const changes: {
      badges?: string[];
      role?: "member" | "admin";
      status?: "active" | "suspended" | "removed";
      premiumOverride?: boolean;
    } = {};
    if (badges.join("\0") !== member.badges.join("\0")) changes.badges = badges;
    if (adminMode && roleChanged) changes.role = role as "member" | "admin";
    if (adminMode && status !== member.status) changes.status = status;
    if (isElleneActor && premiumOverride !== member.premiumOverride) {
      changes.premiumOverride = premiumOverride;
    }
    if (Object.keys(changes).length === 0) {
      onOpenChange(false);
      return;
    }
    if (
      !(await confirm({
        description: [
          t("profile.editMemberConfirm"),
          changes.premiumOverride === undefined
            ? ""
            : changes.premiumOverride
              ? t("admin.giftEffect")
              : withdrawalText,
        ]
          .filter(Boolean)
          .join(" "),
        destructive: changes.status === "removed",
      }))
    )
      return;

    setSaving(true);
    try {
      const updated = await api.patch<AdminMember>(
        `/admin/members/${encodeURIComponent(member.id)}`,
        changes,
      );
      onSaved(updated);
      onOpenChange(false);
      toast.success(t("admin.saved"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("profile.editMemberTitle", { name: member.displayName })}</DialogTitle>
          <p className="text-sm text-muted-foreground">
            @{member.username} · {member.id}
          </p>
        </DialogHeader>

        <div className="space-y-5">
          <MemberEditFields
            member={member}
            badgeCatalog={badgeCatalog}
            actorRole={actorRole}
            staffSelf={staffSelf}
            mode={mode}
            badges={badges}
            setBadges={setBadges}
            role={role}
            setRole={setRole}
            status={status}
            setStatus={setStatus}
            premiumOverride={premiumOverride}
            setPremiumOverride={setPremiumOverride}
            roleCanBeMember={roleCanBeMember}
            isElleneActor={isElleneActor}
            staffTarget={staffTarget}
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={() => void save()} disabled={saving}>
            {saving ? t("common.loading") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
