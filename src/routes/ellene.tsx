import { createFileRoute } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { fmtDate, pageHead } from "@/lib/format";
import { IMG } from "@/data/images";
import { PageHeader } from "@/components/mh/layout/ui";
import { CreationForm } from "@/components/mh/creations/creation-studio";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { MobileCollapsibleSection } from "@/components/mh/ellene/mobile-collapsible-section";
import { SecretChamberPremiumSection } from "@/components/mh/ellene/secret-chamber-premium-section";
import { SecretChamberAdminSection } from "@/components/mh/ellene/secret-chamber-admin-section";

export const Route = createFileRoute("/ellene")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["unavailable"] === "string" ? { unavailable: search["unavailable"] } : {}),
    ...(typeof search["cat"] === "string" ? { cat: search["cat"] } : {}),
    ...(typeof search["collection"] === "string" ? { collection: search["collection"] } : {}),
  }),
  head: () =>
    pageHead(
      "The Secret Chamber",
      "Ellene Masri’s artistic space, announcements and exclusive creations.",
    ),
  component: Ellene,
});

function Ellene() {
  const { t, state, isPremium, role, getMember, refresh } = useStore((store) => ({
    t: store.t,
    isPremium: store.isPremium,
    role: store.role,
    getMember: store.getMember,
    refresh: store.refresh,
    state: {
      announcements: store.state.announcements,
      lang: store.state.lang,
      premium: store.state.premium,
      sanctuaryCreations: store.state.sanctuaryCreations,
    },
  }));
  const search = Route.useSearch();
  const taxonomy = useGalleryTaxonomy("sanctuary");
  const canModerate = role === "admin" || role === "ellene";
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
      <MobileCollapsibleSection title={t("ellene.highlights")} className="mb-10">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {highlights.map((h) => (
            <div
              key={h.k}
              className="min-w-0 rounded-xl border border-border bg-card p-2 text-center sm:p-4"
            >
              <div className="font-display text-xl font-bold text-gold sm:text-3xl">{h.v}</div>
              <div className="text-[8px] uppercase leading-tight tracking-wide text-muted-foreground sm:text-xs sm:tracking-wider">
                {t(h.k)}
              </div>
            </div>
          ))}
        </div>
      </MobileCollapsibleSection>
      <MobileCollapsibleSection title={t("ellene.announcements")} className="mb-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.announcements.map((a) => (
            <article
              id={`announcement-${a.id}`}
              key={a.id}
              className="min-w-0 rounded-xl border border-primary/25 bg-card p-4 transition-shadow sm:p-5"
            >
              <div className="text-xs uppercase tracking-wider text-primary">
                {fmtDate(a.date, state.lang)}
              </div>
              <h3 className="mt-1 text-lg font-semibold">{a.title}</h3>
              {a.image && (
                <MediaPreview
                  src={a.mediaUrl ?? a.image}
                  type={a.mediaType ?? "image"}
                  alt={a.title}
                  className="mt-3 aspect-video w-full rounded-lg"
                  mediaClassName="object-cover"
                />
              )}
              <p className="mt-2 text-sm text-foreground/80">{a.body}</p>
            </article>
          ))}
        </div>
      </MobileCollapsibleSection>
      <SecretChamberPremiumSection
        isPremium={isPremium}
        state={state}
        t={t}
        getMember={getMember}
      />
      {isPremium && (
        <CreationForm
          collapsible
          section="sanctuary"
          categories={taxonomy.categories}
          collections={taxonomy.collections}
          onSubmitted={() => void refresh()}
        />
      )}
      {canModerate && (
        <SecretChamberAdminSection
          taxonomy={taxonomy}
          state={state}
          announcements={state.announcements}
          t={t}
          refresh={refresh}
        />
      )}
    </div>
  );
}
