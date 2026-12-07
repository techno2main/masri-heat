import { NativeSelect } from "@/components/ui/native-fields";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtMoney } from "@/lib/format";
import { TranslationKey } from "@/i18n/en";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { AdminPlan } from "@/components/mh/admin/management/admin-plan";

export function AdminPlansPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: string }) {
  const confirm = useConfirmAction();
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [editing, setEditing] = useState<AdminPlan | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    const result = await api.get<AdminPlan[]>("/admin/plans");
    setPlans(result);
    setEditing((current) => current ?? result[0] ?? null);
  }, []);
  useEffect(() => {
    void load().catch((reason: unknown) => setError(apiErrorText(t, reason)));
  }, [load, t]);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing || saving) return;
    if (!(await confirm())) return;
    setSaving(true);
    setError("");
    try {
      const updated = await api.patch<AdminPlan>(`/admin/plans/${editing.code}`, {
        amount: editing.amount,
        currency: editing.currency,
        interval: editing.interval,
        isActive: editing.isActive,
      });
      setPlans((current) => current.map((plan) => (plan.code === updated.code ? updated : plan)));
      setEditing(updated);
      toast.success(t("admin.premiumPlanSaved"));
    } catch (reason) {
      setError(apiErrorText(t, reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{t("admin.premiumPlans")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("admin.premiumPlanPolicy")}</p>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {plans.map((plan) => (
          <li key={plan.code} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <strong>
                {t(plan.code === "monthly" ? "membership.monthly" : "membership.annual")}
              </strong>
              <p className="text-sm text-muted-foreground">
                {fmtMoney(Number(plan.amount), lang)} /{" "}
                {t(plan.interval === "month" ? "admin.intervalMonth" : "admin.intervalYear")} ·{" "}
                {plan.isActive ? t("admin.premiumPlanActive") : t("admin.premiumPlanInactive")}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setEditing(plan)}>
              {t("admin.shopEdit")}
            </Button>
          </li>
        ))}
      </ul>
      {editing && (
        <form
          className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
          onSubmit={(event) => void save(event)}
        >
          <h3 className="font-semibold sm:col-span-2">
            {t(editing.code === "monthly" ? "membership.monthly" : "membership.annual")}
          </h3>
          <label className="text-sm">
            {t("admin.premiumPlanPrice")}
            <Input
              required
              type="number"
              min="0.01"
              max="99999999.99"
              step="0.01"
              value={editing.amount}
              onChange={(event) => setEditing({ ...editing, amount: event.target.value })}
            />
          </label>
          <label className="text-sm">
            {t("admin.premiumPlanCurrency")}
            <NativeSelect
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
              value={editing.currency}
              onChange={(event) => setEditing({ ...editing, currency: event.target.value })}
            >
              <option value="USD">USD</option>
            </NativeSelect>
          </label>
          <label className="text-sm">
            {t("admin.premiumPlanInterval")}
            <NativeSelect
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"
              value={editing.interval}
              onChange={(event) =>
                setEditing({ ...editing, interval: event.target.value as AdminPlan["interval"] })
              }
            >
              <option value="month">{t("admin.intervalMonth")}</option>
              <option value="year">{t("admin.intervalYear")}</option>
            </NativeSelect>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={editing.isActive}
              onCheckedChange={(checked) => setEditing({ ...editing, isActive: checked === true })}
            />
            {t("admin.premiumPlanActive")}
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? t("admin.loading") : t("admin.shopSave")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
