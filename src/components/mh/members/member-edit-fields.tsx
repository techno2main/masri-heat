import type { Dispatch, SetStateAction } from "react";
import type { TranslationKey } from "@/i18n/en";
import { useStore } from "@/lib/store-context";
import { badgeLabel } from "@/lib/badges";
import type { AdminMember, EditableRole } from "./member-edit-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
export function MemberEditFields({
  member,
  badgeCatalog,
  actorRole,
  staffSelf,
  mode,
  badges,
  setBadges,
  role,
  setRole,
  status,
  setStatus,
  premiumOverride,
  setPremiumOverride,
  roleCanBeMember,
  isElleneActor,
  staffTarget,
}: {
  member: AdminMember;
  badgeCatalog: string[];
  actorRole: "admin" | "ellene";
  staffSelf: boolean;
  mode: "profile" | "admin";
  badges: string[];
  setBadges: Dispatch<SetStateAction<string[]>>;
  role: EditableRole;
  setRole: Dispatch<SetStateAction<EditableRole>>;
  status: AdminMember["status"];
  setStatus: Dispatch<SetStateAction<AdminMember["status"]>>;
  premiumOverride: boolean;
  setPremiumOverride: Dispatch<SetStateAction<boolean>>;
  roleCanBeMember: boolean;
  isElleneActor: boolean;
  staffTarget: boolean;
}) {
  const { t, lang, badgeLabels } = useStore((store) => ({
    t: store.t,
    lang: store.state.lang,
    badgeLabels: store.state.badgeCatalog,
  }));
  const adminMode = mode === "admin";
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

  return (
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
              <p className="text-xs text-muted-foreground">{t("admin.premiumOverrideRoleLock")}</p>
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
  );
}
