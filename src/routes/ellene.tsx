import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { Info, Play } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { fmtDate, pageHead } from "@/lib/format";
import { IMG } from "@/data/images";
import { PageHeader, SectionTitle } from "@/components/mh/ui";

export const Route = createFileRoute("/ellene")({
  validateSearch: (search: Record<string, unknown>) =>
    typeof search["unavailable"] === "string" ? { unavailable: search["unavailable"] } : {},
  head: () =>
    pageHead(
      "The Secret Chamber",
      "The official artistic space of Ellene Masri inside MASRI HEAT.",
    ),
  component: Ellene,
});

function Ellene() {
  const { t, state } = useStore();
  const search = Route.useSearch();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash || state.announcements.length === 0) return undefined;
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
  }, [hash, state.announcements]);
  const media = state.announcements.filter(
    (a) => a.image && (a.kind === "photo" || a.kind === "video"),
  );
  const highlights = [
    { v: "12", k: "ellene.h1" as const },
    { v: "480K", k: "ellene.h2" as const },
    { v: "27", k: "ellene.h3" as const },
  ];
  return (
    <div>
      <PageHeader
        title={t("ellene.title")}
        subtitle={t("ellene.subtitle")}
        image={IMG.elleneStage}
      />
      {search.unavailable === "1" && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/40 bg-primary/10 p-4 text-sm"
        >
          {t("notifications.itemUnavailable")}
        </p>
      )}
      <p className="mb-8 flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-sm text-accent">
        <Info className="size-4 shrink-0" />
        {t("ellene.disclaimer")}
      </p>
      <section className="mb-10">
        <SectionTitle>{t("ellene.highlights")}</SectionTitle>
        <div className="grid grid-cols-3 gap-3">
          {highlights.map((h) => (
            <div key={h.k} className="rounded-xl border border-border bg-card p-4 text-center">
              <div className="font-display text-3xl font-bold text-gold">{h.v}</div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{t(h.k)}</div>
            </div>
          ))}
        </div>
      </section>
      <div className="grid gap-10 lg:grid-cols-2">
        <section>
          <SectionTitle>{t("ellene.announcements")}</SectionTitle>
          <div className="space-y-4">
            {state.announcements.map((a) => (
              <article
                id={`announcement-${a.id}`}
                key={a.id}
                className="rounded-xl border border-primary/25 bg-card p-5 transition-shadow"
              >
                <div className="text-xs uppercase tracking-wider text-primary">
                  {fmtDate(a.date, state.lang)}
                </div>
                <h3 className="mt-1 text-lg font-semibold">{a.title}</h3>
                <p className="mt-2 text-sm text-foreground/80">{a.body}</p>
              </article>
            ))}
          </div>
        </section>
        <section>
          <SectionTitle>
            {t("ellene.photos")} & {t("ellene.videos")}
          </SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {media.map((a) => (
              <figure key={a.id} className="relative overflow-hidden rounded-xl gold-frame">
                <img
                  src={a.image}
                  alt={a.title}
                  loading="lazy"
                  className="aspect-4/5 w-full object-cover"
                />
                {a.kind === "video" && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="rounded-full bg-gold p-3 text-primary-foreground">
                      <Play className="size-5" />
                    </span>
                  </span>
                )}
                <figcaption className="absolute inset-x-0 bottom-0 bg-veil p-3 pt-8 text-sm">
                  {a.title}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-8">
            <SectionTitle>{t("ellene.exclusive")}</SectionTitle>
          </div>
          <img
            src={IMG.sanctuary}
            alt=""
            loading="lazy"
            className="aspect-video w-full rounded-xl object-cover gold-frame"
          />
        </section>
      </div>
    </div>
  );
}
