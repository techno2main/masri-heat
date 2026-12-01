import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Crown, Lock, Play } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { IMG } from "@/data/images";
import type { PremiumItem } from "@/data/types";
import { PageHeader } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/sanctuary")({
  validateSearch: (search: Record<string, unknown>) =>
    typeof search["unavailable"] === "string" ? { unavailable: search["unavailable"] } : {},
  head: () =>
    pageHead(
      "The Sanctuary",
      "Exclusive videos, behind the scenes and rare creations for Premium members.",
    ),
  component: Sanctuary,
});

function Sanctuary() {
  const { t, isPremium, state } = useStore();
  const search = Route.useSearch();
  const { hash } = useLocation();
  const [item, setItem] = useState<PremiumItem | null>(null);
  useEffect(() => {
    if (!hash || state.premium.length === 0) return undefined;
    const target = document.getElementById(hash);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!target) return undefined;
    target.classList.add("ring-2", "ring-primary", "shadow-[0_0_30px_hsl(var(--primary)/0.28)]");
    const timer = window.setTimeout(
      () =>
        target.classList.remove(
          "ring-2",
          "ring-primary",
          "shadow-[0_0_30px_hsl(var(--primary)/0.28)]",
        ),
      3500,
    );
    return () => window.clearTimeout(timer);
  }, [hash, state.premium]);
  return (
    <div>
      <PageHeader
        title={t("sanctuary.title")}
        subtitle={t("sanctuary.subtitle")}
        image={IMG.sanctuary}
      />
      {search.unavailable === "1" && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/40 bg-primary/10 p-4 text-sm"
        >
          {t("notifications.itemUnavailable")}
        </p>
      )}
      {!isPremium && (
        <section className="mb-8 rounded-xl border border-primary/40 bg-card p-6 text-center shadow-gold">
          <Lock className="mx-auto size-8 text-primary" />
          <h2 className="mt-3 text-2xl font-bold text-gold">{t("sanctuary.unlock")}</h2>
          <p className="mt-1 text-muted-foreground">{t("sanctuary.lockedText")}</p>
          <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-sm">
            {(["sanctuary.b1", "sanctuary.b2", "sanctuary.b3", "sanctuary.b4"] as const).map(
              (k) => (
                <li key={k} className="flex gap-2">
                  <Check className="size-4 shrink-0 text-primary" />
                  {t(k)}
                </li>
              ),
            )}
          </ul>
          <Button asChild className="mt-5 bg-gold">
            <Link to="/membership">
              <Crown /> {t("membership.choose")}
            </Link>
          </Button>
        </section>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {state.premium.map((p) => (
          <button
            id={`premium-${p.id}`}
            key={p.id}
            disabled={!isPremium}
            onClick={() => setItem(p)}
            className="group overflow-hidden rounded-xl border border-border bg-card text-left enabled:hover:border-primary/60 disabled:cursor-not-allowed"
          >
            <div className="relative">
              <img
                src={p.image}
                alt=""
                loading="lazy"
                className={`aspect-video w-full object-cover ${isPremium ? "" : "blur-md brightness-50"}`}
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-gold p-3 text-primary-foreground">
                  {isPremium ? <Play className="size-5" /> : <Lock className="size-5" />}
                </span>
              </span>
              {p.duration && (
                <span className="absolute bottom-2 right-2 rounded bg-background/80 px-1.5 text-xs">
                  {p.duration}
                </span>
              )}
            </div>
            <div className="p-4">
              <div className="text-xs uppercase tracking-wider text-primary">
                {t(`sanctuary.kind.${p.kind}`)}
              </div>
              <div className="mt-1 font-semibold">{p.title}</div>
              <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
            </div>
          </button>
        ))}
      </div>
      <Dialog open={!!item} onOpenChange={(o) => !o && setItem(null)}>
        <DialogContent className="max-w-2xl">
          {item && (
            <>
              <DialogHeader>
                <DialogTitle>{item.title}</DialogTitle>
                <DialogDescription>{t("sanctuary.demoPlay")}</DialogDescription>
              </DialogHeader>
              <div className="relative overflow-hidden rounded-lg">
                <img src={item.image} alt="" className="aspect-video w-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <Play className="size-14 text-primary" />
                </span>
              </div>
              <p className="text-sm text-muted-foreground">{item.description}</p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
