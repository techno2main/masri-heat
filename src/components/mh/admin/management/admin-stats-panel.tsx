import { languages } from "@/i18n/languages";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, apiErrorText } from "@/lib/api/client";
import { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";
import { AdminStats } from "@/components/mh/admin/management/admin-stats";
import { StatsBreakdown } from "@/components/mh/admin/management/stats-breakdown";

export function AdminStatsPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: string }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    void api
      .get<AdminStats>("/admin/stats")
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadFailed(true);
        toast.error(apiErrorText(t, error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryCount, t]);

  if (loading)
    return <p className="py-8 text-center text-sm text-muted-foreground">{t("admin.loading")}</p>;
  if (loadFailed || !stats)
    return (
      <div className="space-y-3 rounded-xl border border-destructive/40 p-8 text-center">
        <p className="text-sm text-destructive">{t("error.server")}</p>
        <Button variant="outline" onClick={() => setRetryCount((count) => count + 1)}>
          {t("admin.retry")}
        </Button>
      </div>
    );

  const revenue = new Intl.NumberFormat(languages[lang]?.locale ?? lang, {
    style: "currency",
    currency: stats.currency,
  }).format(Number(stats.simulatedRevenueThisMonth));
  const metrics = [
    ["admin.postsLast7Days", stats.postsLast7Days],
    ["admin.papyrusSubscribers", stats.activePapyrusSubscribers],
    ["admin.paidOrdersThisMonth", stats.paidOrdersThisMonth],
    ["admin.simulatedRevenueThisMonth", revenue],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">{t(label)}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <StatsBreakdown
          title={t("admin.membersByRole")}
          values={stats.membersByRole}
          t={t}
          prefix="role"
        />
        <StatsBreakdown
          title={t("admin.membersByStatus")}
          values={stats.membersByStatus}
          t={t}
          prefix="admin.status"
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("admin.statsUpdatedOnLoad")}</p>
    </div>
  );
}
