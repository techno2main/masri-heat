import { createFileRoute } from "@tanstack/react-router";
import { Check, Crown, Minus } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { fmtDate, fmtMoney, pageHead } from "@/lib/format";
import { api, apiErrorText } from "@/lib/api/client";
import { PageHeader, SectionTitle } from "@/components/mh/layout/ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";

export const Route = createFileRoute("/membership")({
  head: () =>
    pageHead(
      "The Inner Circle",
      "Free membership by invitation, Premium for the inner circle of MASRI HEAT.",
    ),
  component: Membership,
});

function Membership() {
  const { t, state, me, isPremium, refresh } = useStore((store) => ({
    t: store.t,
    me: store.me,
    isPremium: store.isPremium,
    refresh: store.refresh,
    state: {
      lang: store.state.lang,
      premiumPlans: store.state.premiumPlans,
      purchases: store.state.purchases,
    },
  }));
  const confirm = useConfirmAction();
  const { monthly, annual } = state.premiumPlans;
  const subscribe = async (plan: "monthly" | "annual") => {
    if (!me) return;
    if (!(await confirm())) return;
    void api
      .post("/subscriptions", { planCode: plan })
      .then(() => refresh())
      .then(() => toast.success(t("membership.simulated")))
      .catch((error: unknown) => toast.error(apiErrorText(t, error)));
  };
  const plans = [
    {
      id: "free" as const,
      name: t("membership.free"),
      price: t("membership.freePrice"),
      suffix: "",
      features: [true, true, true, false, false, false],
    },
    ...(state.premiumPlans.monthlyActive
      ? [
          {
            id: "monthly" as const,
            name: t("membership.monthly"),
            price: fmtMoney(monthly, state.lang),
            suffix: t("membership.perMonth"),
            features: [true, true, true, true, true, true],
          },
        ]
      : []),
    ...(state.premiumPlans.annualActive
      ? [
          {
            id: "annual" as const,
            name: t("membership.annual"),
            price: fmtMoney(annual, state.lang),
            suffix: t("membership.perYear"),
            features: [true, true, true, true, true, true],
            badge: t("membership.save"),
          },
        ]
      : []),
  ];
  const fKeys = [
    "membership.f1",
    "membership.f2",
    "membership.f3",
    "membership.f4",
    "membership.f5",
    "membership.f6",
  ] as const;
  return (
    <div>
      <PageHeader title={t("membership.title")} subtitle={t("membership.subtitle")} />
      <p className="mb-6 text-sm text-muted-foreground">{t("membership.pricePolicy")}</p>
      {me && (
        <div className="mb-8 flex items-center gap-3 rounded-xl border border-primary/40 bg-card p-4">
          <Crown className="size-5 text-primary" />
          <span className="text-sm text-muted-foreground">{t("membership.current")}:</span>
          <span className="font-semibold text-gold">{t(`role.${me.role}`)}</span>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const current = p.id === "free" ? !isPremium : false;
          return (
            <div
              key={p.id}
              className={cn(
                "relative flex flex-col rounded-xl border bg-card p-6",
                p.id === "annual" ? "border-primary shadow-gold" : "border-border",
              )}
            >
              {p.badge && (
                <span className="absolute -top-3 right-4 rounded-full bg-gold px-3 py-0.5 text-xs font-bold text-primary-foreground">
                  {p.badge}
                </span>
              )}
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <div className="mt-2">
                <span className="font-display text-3xl font-bold text-gold">{p.price}</span>
                <span className="text-sm text-muted-foreground">{p.suffix}</span>
              </div>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {fKeys.map((k, i) => (
                  <li
                    key={k}
                    className={cn("flex gap-2", !p.features[i] && "text-muted-foreground")}
                  >
                    {p.features[i] ? (
                      <Check className="size-4 shrink-0 text-primary" />
                    ) : (
                      <Minus className="size-4 shrink-0" />
                    )}
                    {t(k)}
                  </li>
                ))}
              </ul>
              {p.id === "free" ? (
                <Button variant="outline" disabled className="mt-6">
                  {current ? t("membership.currentPlan") : t("membership.free")}
                </Button>
              ) : (
                <Button
                  className={cn("mt-6", p.id === "annual" && "bg-gold")}
                  variant={p.id === "annual" ? "default" : "outline"}
                  onClick={() => subscribe(p.id)}
                >
                  {t("membership.choose")}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <section className="mt-10">
        <SectionTitle>{t("membership.history")}</SectionTitle>
        {state.purchases.length === 0 ? (
          <p className="text-muted-foreground">{t("membership.historyEmpty")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {state.purchases.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <div className="truncate">{p.label}</div>
                  <div className="text-xs text-muted-foreground">{fmtDate(p.date, state.lang)}</div>
                </div>
                <span className="font-semibold text-primary">{fmtMoney(p.amount, state.lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
