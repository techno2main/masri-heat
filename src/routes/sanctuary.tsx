import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Crown, Lock, Play } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { IMG } from "@/data/images";
import type { PremiumItem } from "@/data/types";
import type { GalleryItem } from "@/data/types";
import { PageHeader, SectionTitle } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { CreationForm, CreationModeration } from "@/components/mh/creation-studio";
import { GalleryTaxonomyManager } from "@/components/mh/gallery-taxonomy-manager";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { api } from "@/lib/api/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/sanctuary")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["unavailable"] === "string" ? { unavailable: search["unavailable"] } : {}),
    ...(typeof search["cat"] === "string" ? { cat: search["cat"] } : {}),
    ...(typeof search["collection"] === "string" ? { collection: search["collection"] } : {}),
  }),
  head: () =>
    pageHead(
      "The Sanctuary",
      "Exclusive videos, behind the scenes and rare creations for Premium members.",
    ),
  component: Sanctuary,
});

function Sanctuary() {
  const { t, isPremium, state, role, getMember, refresh } = useStore();
  const taxonomy = useGalleryTaxonomy("sanctuary");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { hash } = useLocation();
  const [item, setItem] = useState<PremiumItem | null>(null);
  const canModerate = role === "admin" || role === "ellene";
  const creations = state.sanctuaryCreations.filter(
    (creation) =>
      (!search.cat || search.cat === "all" || creation.category === search.cat) &&
      (!search.collection ||
        search.collection === "all" ||
        creation.collection === search.collection),
  );
  const updateCategory = async (creation: GalleryItem, category: string) => {
    try {
      await api.patch(`/gallery/${encodeURIComponent(creation.id)}/category`, { category });
      await refresh();
      toast.success(t("gallery.categoryUpdated"));
    } catch {
      toast.error(t("error.server"));
    }
  };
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
      {canModerate && (
        <GalleryTaxonomyManager
          section="sanctuary"
          categories={taxonomy.categories}
          collections={taxonomy.collections}
          onChanged={() => void taxonomy.reload()}
        />
      )}
      {isPremium && (
        <CreationForm
          section="sanctuary"
          categories={taxonomy.categories}
          collections={taxonomy.collections}
          onSubmitted={() => void refresh()}
        />
      )}
      {canModerate && <CreationModeration section="sanctuary" onChanged={() => void refresh()} />}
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
      {isPremium && state.sanctuaryCreations.length > 0 && (
        <section className="mt-10">
          <SectionTitle>{t("creation.sanctuaryCreations")}</SectionTitle>
          <div className="mb-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={!search.cat || search.cat === "all" ? "default" : "outline"}
              onClick={() =>
                navigate({ to: ".", search: (previous) => ({ ...previous, cat: "all" }) })
              }
            >
              {t("common.all")}
            </Button>
            {taxonomy.categories.map((category) => (
              <Button
                key={category.slug}
                size="sm"
                variant={search.cat === category.slug ? "default" : "outline"}
                onClick={() =>
                  navigate({ to: ".", search: (previous) => ({ ...previous, cat: category.slug }) })
                }
              >
                {state.lang === "fr" ? category.titleFr : category.title}
              </Button>
            ))}
          </div>
          <div className="mb-5 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={!search.collection || search.collection === "all" ? "default" : "outline"}
              onClick={() =>
                navigate({ to: ".", search: (previous) => ({ ...previous, collection: "all" }) })
              }
            >
              {t("common.all")}
            </Button>
            {taxonomy.collections.map((collection) => (
              <Button
                key={collection.slug}
                size="sm"
                variant={search.collection === collection.slug ? "default" : "outline"}
                onClick={() =>
                  navigate({
                    to: ".",
                    search: (previous) => ({ ...previous, collection: collection.slug }),
                  })
                }
              >
                {state.lang === "fr" ? collection.titleFr : collection.title}
              </Button>
            ))}
          </div>
          {creations.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">{t("common.empty")}</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {creations.map((creation) => {
              const creator = getMember(creation.creatorId);
              return (
                <article
                  key={creation.id}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  {creation.type === "video" && creation.mediaUrl ? (
                    <video
                      src={creation.mediaUrl}
                      poster={creation.image}
                      controls
                      controlsList="nodownload"
                      playsInline
                      preload="metadata"
                      className="aspect-square w-full object-cover"
                    />
                  ) : (
                    <img
                      src={creation.image}
                      alt={creation.title}
                      draggable={false}
                      loading="lazy"
                      className="aspect-square w-full object-cover"
                    />
                  )}
                  <div className="p-4">
                    <h3 className="font-display text-lg font-semibold">{creation.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("creation.postedBy", {
                        name: creator?.displayName ?? creation.creatorName ?? "—",
                      })}
                    </p>
                    <p className="mt-3 text-sm">{creation.description}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t("gallery.category")}:{" "}
                      {taxonomy.categories.find(
                        (category) => category.slug === creation.category,
                      )?.[state.lang === "fr" ? "titleFr" : "title"] ?? creation.category}
                      {creation.collection &&
                        ` · ${taxonomy.collections.find((collection) => collection.slug === creation.collection)?.[state.lang === "fr" ? "titleFr" : "title"] ?? creation.collection}`}
                    </p>
                    {canModerate && (
                      <label className="mt-3 block text-xs text-muted-foreground">
                        {t("gallery.changeCategory")}
                        <select
                          className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground"
                          value={creation.category}
                          onChange={(event) => void updateCategory(creation, event.target.value)}
                        >
                          {taxonomy.categories.map((category) => (
                            <option key={category.slug} value={category.slug}>
                              {state.lang === "fr" ? category.titleFr : category.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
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
