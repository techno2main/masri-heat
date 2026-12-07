import { NativeInput, NativeSelect, NativeTextarea } from "@/components/ui/native-fields";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Crown, Info, Lock } from "lucide-react";
import { useStore, type StoreContextValue } from "@/lib/store-context";
import { fmtDate, pageHead } from "@/lib/format";
import { IMG } from "@/data/images";
import type { Announcement, GalleryItem, PremiumItem } from "@/data/types";
import { PageHeader, SectionTitle } from "@/components/mh/layout/ui";
import { Button } from "@/components/ui/button";
import { CreationForm, CreationModeration } from "@/components/mh/creations/creation-studio";
import { GalleryTaxonomyManager } from "@/components/mh/gallery/taxonomy-manager";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { api } from "@/lib/api/client";
import { toast } from "sonner";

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

function MobileCollapsibleSection({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const contentId = useId();
  const [isMobile, setIsMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => {
      setIsMobile(query.matches);
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const target = hash ? document.getElementById(hash) : null;
      if (query.matches && window.location.hash) setMobileOpen(true);
    };
    update();
    query.addEventListener("change", update);
    window.addEventListener("hashchange", update);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("hashchange", update);
    };
  }, [contentId]);

  useEffect(() => {
    if (!isMobile || !mobileOpen) return;
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (!hash) return;
    const target = document.getElementById(hash);
    if (target && document.getElementById(contentId)?.contains(target)) {
      requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, [contentId, isMobile, mobileOpen]);

  return (
    <section className={className}>
      {isMobile ? (
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls={contentId}
          onClick={() => setMobileOpen((open) => !open)}
          className="mb-4 flex w-full items-center justify-between gap-3 text-left"
        >
          <span
            role="heading"
            aria-level={2}
            className="flex min-w-0 items-center gap-3 font-display text-lg font-semibold text-primary"
          >
            <span className="h-px w-6 shrink-0 bg-primary/60" />
            <span className="truncate">{title}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`size-4 shrink-0 transition-transform ${mobileOpen ? "rotate-180" : ""}`}
          />
        </button>
      ) : (
        <SectionTitle>{title}</SectionTitle>
      )}
      {(!isMobile || mobileOpen) && <div id={contentId}>{children}</div>}
    </section>
  );
}

function SecretChamberPremiumSection({
  isPremium,
  state,
  t,
  getMember,
}: {
  isPremium: boolean;
  state: Pick<
    StoreContextValue["state"],
    "announcements" | "lang" | "premium" | "sanctuaryCreations"
  >;
  t: StoreContextValue["t"];
  getMember: StoreContextValue["getMember"];
}) {
  const rubrics = [
    { id: "announcements", label: t("ellene.rubric.announcements") },
    { id: "behind_the_scenes", label: t("ellene.rubric.behindTheScenes") },
    { id: "creations", label: t("ellene.rubric.creations") },
  ] as const;
  const premiumSlides = state.premium.map((item) => ({
    id: `premium-${item.id}`,
    title: item.title,
    description: item.description,
    image: item.image,
    mediaUrl: item.mediaUrl,
    mediaType: item.mediaType ?? "image",
    duration: item.duration,
    rubric:
      item.rubric ??
      (item.kind === "announcement"
        ? "announcements"
        : item.kind === "bts"
          ? "behind_the_scenes"
          : item.kind === "creation"
            ? "creations"
            : "creations"),
  }));
  const communitySlides = state.sanctuaryCreations.map((creation) => {
    const creator = getMember(creation.creatorId);
    return {
      id: `creation-${creation.id}`,
      title: creation.title,
      description: `${creation.description} · ${t("creation.postedBy", { name: creator?.displayName ?? creation.creatorName ?? "—" })}`,
      image: creation.image,
      mediaUrl: creation.mediaUrl ?? undefined,
      mediaType: creation.type,
      rubric: "creations" as const,
    };
  });
  const slides = [...premiumSlides, ...(isPremium ? communitySlides : [])];

  return (
    <MobileCollapsibleSection title={t("ellene.premiumTitle")} className="mt-12 space-y-6">
      <p className="-mt-2 text-sm text-muted-foreground">{t("ellene.premiumDescription")}</p>
      {!isPremium && (
        <section className="rounded-xl border border-primary/40 bg-card p-6 text-center shadow-gold">
          <Lock className="mx-auto size-8 text-primary" />
          <h2 className="mt-3 text-2xl font-bold text-gold">{t("sanctuary.unlock")}</h2>
          <p className="mt-1 text-muted-foreground">{t("sanctuary.lockedText")}</p>
          <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-sm">
            {(["sanctuary.b1", "sanctuary.b2", "sanctuary.b3", "sanctuary.b4"] as const).map(
              (key) => (
                <li key={key} className="flex gap-2">
                  <Check className="size-4 shrink-0 text-primary" />
                  {t(key)}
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
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {rubrics.map((rubric) => (
          <ExclusiveRubricCard
            key={rubric.id}
            id={rubric.id}
            title={rubric.label}
            items={slides.filter((slide) => slide.rubric === rubric.id)}
            isPremium={isPremium}
            t={t}
          />
        ))}
      </div>
    </MobileCollapsibleSection>
  );
}

type ExclusiveSlide = {
  id: string;
  title: string;
  description: string;
  image: string;
  mediaUrl?: string | undefined;
  mediaType: "image" | "video";
  duration?: string | undefined;
};

function ExclusiveRubricCard({
  id,
  title,
  items,
  isPremium,
  t,
}: {
  id: string;
  title: string;
  items: ExclusiveSlide[];
  isPremium: boolean;
  t: StoreContextValue["t"];
}) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const itemKey = items.map((item) => item.id).join("|");
  const highlightedId =
    typeof window === "undefined" ? "" : decodeURIComponent(window.location.hash.slice(1));
  const navigate = (direction: -1 | 1) => {
    const element = track.current;
    if (!element) return;
    element.scrollBy({ left: direction * element.clientWidth, behavior: "smooth" });
  };
  const updateActive = () => {
    const element = track.current;
    if (element?.clientWidth) {
      setActive(Math.min(items.length - 1, Math.round(element.scrollLeft / element.clientWidth)));
    }
  };
  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    const targetIndex = itemKey.split("|").indexOf(hash);
    if (targetIndex < 0) return;
    const element = track.current;
    if (!element) return;
    requestAnimationFrame(() => {
      element.scrollTo({ left: targetIndex * element.clientWidth, behavior: "smooth" });
      setActive(targetIndex);
    });
  }, [itemKey]);

  return (
    <article
      id={`exclusive-${id}`}
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-card"
    >
      <header className="flex min-h-14 items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
        <h3 className="min-w-0 truncate font-display text-sm font-semibold text-primary sm:text-base">
          {title}
        </h3>
        {items.length > 1 && (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-7"
              aria-label={t("common.previous")}
              onClick={() => navigate(-1)}
              disabled={active === 0}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-7"
              aria-label={t("common.next")}
              onClick={() => navigate(1)}
              disabled={active >= items.length - 1}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </header>
      {items.length ? (
        <>
          <div
            ref={track}
            onScroll={updateActive}
            role="region"
            className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none [&::-webkit-scrollbar]:hidden"
            aria-label={title}
          >
            {items.map((item) => {
              const playable = item.mediaType === "video" && !!item.mediaUrl;
              return (
                <section
                  key={item.id}
                  id={item.id}
                  className={`w-full min-w-0 shrink-0 snap-center ${highlightedId === item.id ? "rounded-lg ring-2 ring-primary shadow-[0_0_24px_hsl(var(--primary)/0.28)]" : ""}`}
                >
                  <div className="relative">
                    <MediaPreview
                      src={playable ? item.mediaUrl! : item.image}
                      type={playable ? "video" : "image"}
                      poster={playable ? item.image : undefined}
                      alt={item.title}
                      className="aspect-4/3 w-full"
                      mediaClassName="object-cover"
                    />
                    {!isPremium && (
                      <span className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-background/35 backdrop-blur-sm">
                        <Lock className="size-6 text-primary" />
                      </span>
                    )}
                    {item.duration && (
                      <span className="absolute bottom-2 right-2 rounded bg-background/85 px-1.5 py-0.5 text-xs">
                        {item.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-3 sm:p-4">
                    <h4 className="line-clamp-2 min-h-10 text-sm font-semibold sm:text-base">
                      {item.title}
                    </h4>
                    <p className="mt-1 line-clamp-3 min-h-15 text-xs text-muted-foreground sm:text-sm">
                      {item.description}
                    </p>
                  </div>
                </section>
              );
            })}
          </div>
          <footer className="flex min-h-9 items-center justify-between border-t border-border px-3 text-xs text-muted-foreground sm:px-4">
            <span>
              {t("ellene.rubric.itemPosition", { current: active + 1, total: items.length })}
            </span>
            <span>{t("ellene.rubric.mediaCount", { count: items.length })}</span>
          </footer>
        </>
      ) : (
        <p className="flex aspect-4/3 items-center justify-center px-4 text-center text-sm text-muted-foreground">
          {t("ellene.rubric.empty")}
        </p>
      )}
    </article>
  );
}
const contentInputClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground";

function SecretChamberContentManager({
  announcements,
  refresh,
  t,
}: {
  announcements: Announcement[];
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  return (
    <section className="space-y-4 rounded-xl border border-primary/30 bg-card p-4">
      <SectionTitle>{t("ellene.managePageContent")}</SectionTitle>
      <AnnouncementContentManager announcements={announcements} refresh={refresh} t={t} />
      <PremiumContentManager refresh={refresh} t={t} />
    </section>
  );
}

function AnnouncementContentManager({
  announcements,
  refresh,
  t,
}: {
  announcements: Announcement[];
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  return (
    <section className="space-y-3">
      <h3 className="font-display text-lg font-semibold text-gold">
        {t("ellene.manageAnnouncements")}
      </h3>
      <AnnouncementContentForm refresh={refresh} t={t} />
      {announcements.map((item) => (
        <AnnouncementContentForm key={item.id} item={item} refresh={refresh} t={t} />
      ))}
    </section>
  );
}

function AnnouncementContentForm({
  item,
  refresh,
  t,
}: {
  item?: Announcement;
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [kind, setKind] = useState<Announcement["kind"]>(item?.kind ?? "announcement");
  const [date, setDate] = useState(item?.date ?? new Date().toISOString().slice(0, 10));
  const [mediaId, setMediaId] = useState(item?.mediaId ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [removeMedia, setRemoveMedia] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      let nextMediaId = removeMedia ? null : mediaId;
      if (file) {
        const upload = new FormData();
        upload.set("file", file);
        nextMediaId = (await api.form<{ id: string }>("/media", upload)).id;
      }
      const payload = {
        kind,
        title,
        body,
        mediaId: nextMediaId,
        publishedOn: date,
        status: "published",
      };
      if (item) await api.patch(`/announcements/${encodeURIComponent(item.id)}`, payload);
      else await api.post("/announcements", payload);
      await refresh();
      toast.success(t("admin.saved"));
      if (!item) {
        setTitle("");
        setBody("");
        setKind("announcement");
        setDate(new Date().toISOString().slice(0, 10));
        setMediaId(null);
        setFile(null);
        setRemoveMedia(false);
      } else {
        setMediaId(nextMediaId);
        setFile(null);
        setRemoveMedia(false);
      }
    } catch {
      toast.error(t("error.server"));
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    if (!item || !window.confirm(t("common.confirmAction"))) return;
    setBusy(true);
    try {
      await api.delete(`/announcements/${encodeURIComponent(item.id)}`);
      await refresh();
      toast.success(t("admin.saved"));
    } catch {
      toast.error(t("error.server"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="rounded-lg border border-border bg-background/40 p-3">
      <summary className="cursor-pointer font-medium">
        {item ? item.title : `+ ${t("ellene.addAnnouncement")}`}
      </summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void save(event)}>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentTitle")}</span>
          <NativeInput
            required
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentType")}</span>
          <NativeSelect
            value={kind}
            onChange={(event) => setKind(event.target.value as Announcement["kind"])}
            className={contentInputClass}
          >
            <option value="announcement">{t("ellene.contentAnnouncement")}</option>
            <option value="news">{t("ellene.contentNews")}</option>
            <option value="photo">{t("ellene.contentPhoto")}</option>
            <option value="video">{t("ellene.contentVideo")}</option>
          </NativeSelect>
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>{t("ellene.contentText")}</span>
          <NativeTextarea
            required
            maxLength={20000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className={`${contentInputClass} min-h-24 py-2`}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentDate")}</span>
          <NativeInput
            required
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentCover")}</span>
          <NativeInput
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="block w-full text-xs"
          />
          {mediaId && (
            <span className="block text-xs text-muted-foreground">
              {t("ellene.contentCoverSaved")}
            </span>
          )}
          {mediaId && (
            <span className="flex items-center gap-2 text-xs">
              <NativeInput
                type="checkbox"
                checked={removeMedia}
                onChange={(event) => setRemoveMedia(event.target.checked)}
              />
              {t("ellene.removeCover")}
            </span>
          )}
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" size="sm" disabled={busy}>
            {t("common.save")}
          </Button>
          {item && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void archive()}
            >
              {t("ellene.archiveContent")}
            </Button>
          )}
        </div>
      </form>
    </details>
  );
}

function PremiumContentManager({
  refresh,
  t,
}: {
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  const [items, setItems] = useState<PremiumItem[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void api
      .get<PremiumItem[]>("/admin/premium-items")
      .then(setItems)
      .catch(() => setFailed(true));
  }, []);
  const updateItem = (saved: PremiumItem) => {
    setItems((current) => {
      const index = current.findIndex((item) => item.id === saved.id);
      if (index < 0) return [saved, ...current];
      return current.map((item) => (item.id === saved.id ? saved : item));
    });
    void refresh();
  };

  return (
    <section className="space-y-3">
      <h3 className="font-display text-lg font-semibold text-gold">
        {t("ellene.manageExclusive")}
      </h3>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("ellene.manageLoadFailed")}
        </p>
      )}
      <PremiumContentForm refresh={refresh} t={t} onSaved={updateItem} />
      {items.map((item) => (
        <PremiumContentForm
          key={item.id}
          item={item}
          refresh={refresh}
          t={t}
          onSaved={updateItem}
        />
      ))}
    </section>
  );
}

function PremiumContentForm({
  item,
  refresh,
  t,
  onSaved,
}: {
  item?: PremiumItem;
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
  onSaved: (item: PremiumItem) => void;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [rubric, setRubric] = useState<NonNullable<PremiumItem["rubric"]>>(
    item?.rubric ?? "creations",
  );
  const [duration, setDuration] = useState(item?.duration ?? "");
  const [status, setStatus] = useState<NonNullable<PremiumItem["status"]>>(
    item?.status ?? "published",
  );
  const [mediaId, setMediaId] = useState(item?.mediaId ?? null);
  const [assetId, setAssetId] = useState(item?.assetId ?? null);
  const [removeCover, setRemoveCover] = useState(false);
  const [removeVideo, setRemoveVideo] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      let nextMediaId = removeCover ? null : mediaId;
      let nextAssetId = removeVideo ? null : assetId;
      if (cover) {
        const upload = new FormData();
        upload.set("file", cover);
        nextMediaId = (await api.form<{ id: string }>("/media", upload)).id;
      }
      if (video) {
        const upload = new FormData();
        upload.set("file", video);
        nextAssetId = (await api.form<{ id: string }>("/media", upload)).id;
      }
      const payload = {
        title,
        description,
        rubric,
        mediaId: nextMediaId,
        assetId: nextAssetId,
        duration,
        status,
      };
      const saved = item
        ? await api.patch<PremiumItem>(
            `/admin/premium-items/${encodeURIComponent(item.id)}`,
            payload,
          )
        : await api.post<PremiumItem>("/admin/premium-items", payload);
      onSaved(saved);
      await refresh();
      toast.success(t("admin.saved"));
      setMediaId(nextMediaId);
      setAssetId(nextAssetId);
      setCover(null);
      setVideo(null);
      setRemoveCover(false);
      setRemoveVideo(false);
      if (!item) {
        setTitle("");
        setDescription("");
        setRubric("creations");
        setDuration("");
        setStatus("published");
        setMediaId(null);
        setAssetId(null);
      }
    } catch {
      toast.error(t("error.server"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="rounded-lg border border-border bg-background/40 p-3">
      <summary className="cursor-pointer font-medium">
        {item
          ? `${item.title}${item.status && item.status !== "published" ? ` · ${t(`ellene.status.${item.status}`)}` : ""}`
          : `+ ${t("ellene.addExclusive")}`}
      </summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void save(event)}>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentTitle")}</span>
          <NativeInput
            required
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentRubric")}</span>
          <NativeSelect
            value={rubric}
            onChange={(event) => setRubric(event.target.value as typeof rubric)}
            className={contentInputClass}
          >
            <option value="announcements">{t("ellene.rubric.announcements")}</option>
            <option value="behind_the_scenes">{t("ellene.rubric.behindTheScenes")}</option>
            <option value="creations">{t("ellene.rubric.creations")}</option>
          </NativeSelect>
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>{t("ellene.contentText")}</span>
          <NativeTextarea
            required
            maxLength={10000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={`${contentInputClass} min-h-24 py-2`}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentCover")}</span>
          <NativeInput
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={!!video && (!mediaId || removeCover)}
            onChange={(event) => setCover(event.target.files?.[0] ?? null)}
            className="block w-full text-xs"
          />
          {mediaId && (
            <span className="block text-xs text-muted-foreground">
              {t("ellene.contentCoverSaved")}
            </span>
          )}
          {mediaId && (
            <span className="flex items-center gap-2 text-xs">
              <NativeInput
                type="checkbox"
                checked={removeCover}
                onChange={(event) => setRemoveCover(event.target.checked)}
              />
              {t("ellene.removeCover")}
            </span>
          )}
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentVideo")}</span>
          <NativeInput
            type="file"
            accept="video/mp4,video/webm"
            onChange={(event) => setVideo(event.target.files?.[0] ?? null)}
            className="block w-full text-xs"
          />
          {assetId && (
            <span className="block text-xs text-muted-foreground">
              {t("ellene.contentVideoSaved")}
            </span>
          )}
          {assetId && (
            <span className="flex items-center gap-2 text-xs">
              <NativeInput
                type="checkbox"
                checked={removeVideo}
                onChange={(event) => setRemoveVideo(event.target.checked)}
              />
              {t("ellene.removeVideo")}
            </span>
          )}
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentDuration")}</span>
          <NativeInput
            placeholder="18:42"
            pattern="[0-9]{1,4}:[0-5][0-9]"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentStatus")}</span>
          <NativeSelect
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
            className={contentInputClass}
          >
            <option value="published">{t("ellene.status.published")}</option>
            <option value="draft">{t("ellene.status.draft")}</option>
            <option value="archived">{t("ellene.status.archived")}</option>
          </NativeSelect>
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" size="sm" disabled={busy}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </details>
  );
}

function PublishedCreationEditor({
  creation,
  categories,
  collections,
  refresh,
  t,
  lang,
}: {
  creation: GalleryItem;
  categories: ReturnType<typeof useGalleryTaxonomy>["categories"];
  collections: ReturnType<typeof useGalleryTaxonomy>["collections"];
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
  lang: StoreContextValue["state"]["lang"];
}) {
  const [title, setTitle] = useState(creation.title);
  const [description, setDescription] = useState(creation.description);
  const [tool, setTool] = useState(creation.tool);
  const [category, setCategory] = useState(creation.category);
  const [collection, setCollection] = useState(creation.collection || "");
  const [busy, setBusy] = useState(false);
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/gallery/${encodeURIComponent(creation.id)}`, {
        title,
        description,
        tool,
        category,
        collection: collection || null,
      });
      await refresh();
      toast.success(t("admin.saved"));
    } catch {
      toast.error(t("error.server"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="rounded-lg border border-border bg-background/40 p-3">
      <summary className="cursor-pointer font-medium">{creation.title}</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void save(event)}>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentTitle")}</span>
          <NativeInput
            required
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentTool")}</span>
          <NativeInput
            maxLength={120}
            value={tool}
            onChange={(event) => setTool(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("gallery.category")}</span>
          <NativeSelect
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={contentInputClass}
          >
            {categories.map((item) => (
              <option key={item.slug} value={item.slug}>
                {lang === "fr" ? item.titleFr : item.title}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("gallery.collection")}</span>
          <NativeSelect
            value={collection}
            onChange={(event) => setCollection(event.target.value)}
            className={contentInputClass}
          >
            <option value="">{t("gallery.noCollection")}</option>
            {collections.map((item) => (
              <option key={item.slug} value={item.slug}>
                {lang === "fr" ? item.titleFr : item.title}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>{t("ellene.contentText")}</span>
          <NativeTextarea
            required
            maxLength={5000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={`${contentInputClass} min-h-24 py-2`}
          />
        </label>
        <div className="sm:col-span-2">
          <Button size="sm" type="submit" disabled={busy}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </details>
  );
}

function SecretChamberAdminSection({
  taxonomy,
  state,
  announcements,
  t,
  refresh,
}: {
  taxonomy: ReturnType<typeof useGalleryTaxonomy>;
  state: Pick<StoreContextValue["state"], "lang" | "sanctuaryCreations">;
  announcements: Announcement[];
  t: StoreContextValue["t"];
  refresh: StoreContextValue["refresh"];
}) {
  return (
    <MobileCollapsibleSection
      title={t("ellene.contentManagement")}
      className="mt-14 space-y-6 border-t border-border pt-8"
    >
      <GalleryTaxonomyManager
        section="sanctuary"
        categories={taxonomy.categories}
        collections={taxonomy.collections}
        onChanged={() => void taxonomy.reload()}
      />
      <SecretChamberContentManager announcements={announcements} refresh={refresh} t={t} />
      <CreationModeration section="sanctuary" onChanged={() => void refresh()} />
      {state.sanctuaryCreations.length > 0 && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <h3 className="font-display text-lg font-semibold text-gold">
            {t("ellene.publishedCreations")}
          </h3>
          <div className="space-y-2">
            {state.sanctuaryCreations.map((creation) => (
              <PublishedCreationEditor
                key={creation.id}
                creation={creation}
                categories={taxonomy.categories}
                collections={taxonomy.collections}
                refresh={refresh}
                t={t}
                lang={state.lang}
              />
            ))}
          </div>
        </div>
      )}
    </MobileCollapsibleSection>
  );
}
