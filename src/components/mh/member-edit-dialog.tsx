import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Member } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { api, apiErrorText } from "@/lib/api/client";
import { useStore } from "@/lib/store-context";
import { useConfirmAction } from "@/components/mh/confirmation-context";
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

type EditableRole = "member" | "premium" | "admin" | "ellene";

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
          {adminMode && !staffSelf && !staffTarget && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>{t("admin.role")}</Label>
                {member.role === "ellene" ? (
                  <p className="rounded-md border px-3 py-2 text-sm">
                    {t("role.ellene")} · {t("admin.memberRoleProtected")}
                  </p>
                ) : (
                  <Select value={role} onValueChange={(value) => setRole(value as EditableRole)}>
                    <SelectTrigger aria-label={t("admin.role")} disabled={member.premiumOverride}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {member.role === "premium" && (
                        <SelectItem value="premium" disabled>
                          {t("role.premium")}
                        </SelectItem>
                      )}
                      <SelectItem value="ellene" disabled>
                        {t("role.ellene")}
                      </SelectItem>
                      <SelectItem value="member" disabled={!roleCanBeMember}>
                        {t("role.member")}
                      </SelectItem>
                      <SelectItem value="admin" disabled={isElleneActor && member.role === "admin"}>
                        {t("role.admin")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
                <p className="text-xs text-muted-foreground">{t("admin.elleneRoleReserved")}</p>
                {member.premiumSubscription && (
                  <p className="text-xs text-muted-foreground">
                    {t("admin.premiumSubscriptionActive")}
                  </p>
                )}
                {member.premiumOverride && (
                  <p className="text-xs text-muted-foreground">
                    {t("admin.premiumOverrideRoleLock")}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>{t("admin.memberStatus")}</Label>
                <Select
                  value={status}
                  onValueChange={(value) => setStatus(value as AdminMember["status"])}
                >
                  <SelectTrigger aria-label={t("admin.memberStatus")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["active", "suspended", "removed"] as const).map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`admin.status.${value}` as TranslationKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>{t("admin.badges")}</Label>
            <div className="grid max-h-48 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
              {badgeCatalog.map((badge) => (
                <label key={badge} className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={badges.includes(badge)}
                    onCheckedChange={(checked) =>
                      setBadges((current) =>
                        checked ? [...current, badge] : current.filter((value) => value !== badge),
                      )
                    }
                  />
                  {badgeLabel(badge, lang, badgeLabels, t)}
                </label>
              ))}
            </div>
          </div>

          {isElleneActor && !staffSelf && !staffTarget && (
            <div className="space-y-2 rounded-md border p-3">
              <p>
                {t(`role.${member.role}`)} · {subscriptionText}
              </p>
              {member.legacyPremium && <p>{t("admin.keepLegacy")}</p>}
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={premiumOverride}
                  disabled={member.role === "admin" || member.role === "ellene"}
                  onCheckedChange={(checked) => setPremiumOverride(checked === true)}
                />
                {t("admin.premiumOverride")}
              </label>
              <p className="text-xs text-muted-foreground">
                {member.premiumOverride
                  ? t("admin.premiumOverrideActive")
                  : t("admin.premiumOverrideDescription")}
              </p>
            </div>
          )}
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
