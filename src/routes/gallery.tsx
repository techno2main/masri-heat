import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Play, Search } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { fmtDate, pageHead } from "@/lib/format";
import type { GalleryItem } from "@/data/types";
import { MemberName, PageHeader, SectionTitle } from "@/components/mh/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CreationForm, CreationModeration } from "@/components/mh/creation-studio";
import { GalleryTaxonomyManager } from "@/components/mh/gallery-taxonomy-manager";
import { MediaPreview } from "@/components/mh/media-preview";
import { closeGalleryTaxonomyManager } from "@/lib/gallery-taxonomy-ui";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { api } from "@/lib/api/client";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/gallery")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { type?: string; cat?: string; collection?: string } => ({
    ...(typeof s["type"] === "string" ? { type: s["type"] } : {}),
    ...(typeof s["cat"] === "string" ? { cat: s["cat"] } : {}),
    ...(typeof s["collection"] === "string" ? { collection: s["collection"] } : {}),
  }),
  head: () =>
    pageHead("The Gallery", "Ellene's AI artistic universe and the community's creations."),
  component: Gallery,
});

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1 text-sm",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Gallery() {
  const { t, state, getMember, role, refresh } = useStore();
  const taxonomy = useGalleryTaxonomy("gallery");
  const search = Route.useSearch();
  const type = search.type ?? "all";
  const cat = search.cat ?? "all";
  const collection = search.collection ?? "all";
  const navigate = Route.useNavigate();
  const [item, setItem] = useState<GalleryItem | null>(null);
  const list = state.gallery.filter(
    (g) =>
      (type === "all" || g.type === type) &&
      (cat === "all" || g.category === cat) &&
      (collection === "all" || g.collection === collection),
  );
  const creator = item ? getMember(item.creatorId) : undefined;
  const canModerate = role === "admin" || role === "ellene";
  const saveCategory = async (target: GalleryItem, category: string) => {
    try {
      await api.patch(`/gallery/${encodeURIComponent(target.id)}/category`, { category });
      setItem((current) => (current?.id === target.id ? { ...current, category } : current));
      await refresh();
      toast.success(t("gallery.categoryUpdated"));
    } catch {
      toast.error(t("error.server"));
    }
  };
  return (
    <div>
      <PageHeader title={t("gallery.title")} subtitle={t("gallery.subtitle")} />
      {canModerate && (
        <GalleryTaxonomyManager
          section="gallery"
          categories={taxonomy.categories}
          collections={taxonomy.collections}
          onChanged={() => void taxonomy.reload()}
        />
      )}
      <CreationForm
        section="gallery"
        categories={taxonomy.categories}
        collections={taxonomy.collections}
        onSubmitted={() => void refresh()}
      />
      {canModerate && <CreationModeration section="gallery" onChanged={() => void refresh()} />}
      <section className="mb-8">
        <SectionTitle>{t("gallery.collections")}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-3">
          {taxonomy.collections.map((c) => {
            const items = state.gallery.filter((g) => g.collection === c.slug);
            const cover = items[0];
            const coverSrc =
              cover?.type === "video" ? (cover.mediaUrl ?? cover.image) : cover?.image;
            return (
              <article
                key={c.slug}
                className="group relative overflow-hidden rounded-xl gold-frame"
              >
                {coverSrc ? (
                  <MediaPreview
                    src={coverSrc}
                    type={cover?.type ?? "image"}
                    poster={cover?.image}
                    alt={cover?.title ?? (state.lang === "fr" ? c.titleFr : c.title)}
                    className="h-32 w-full"
                    mediaClassName="transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-32 w-full bg-card" />
                )}
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      to: ".",
                      search: (p: { type?: string; cat?: string; collection?: string }) => ({
                        ...p,
                        collection: c.slug,
                      }),
                    })
                  }
                  className="absolute inset-x-0 bottom-0 flex flex-col justify-end bg-veil p-3 pt-10 text-left"
                >
                  <span className="font-display font-semibold text-gold">
                    {state.lang === "fr" ? c.titleFr : c.title}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("gallery.pieces", { n: items.length })}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      </section>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {(["all", "image", "video"] as const).map((v) => (
          <Chip
            key={v}
            active={type === v}
            onClick={() =>
              navigate({
                to: ".",
                search: (p: { type?: string; cat?: string; collection?: string }) => ({
                  ...p,
                  type: v,
                }),
              })
            }
          >
            {v === "all" ? t("common.all") : t(v === "image" ? "gallery.images" : "gallery.videos")}
          </Chip>
        ))}
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        <Chip
          active={cat === "all"}
          onClick={() => {
            closeGalleryTaxonomyManager();
            navigate({
              to: ".",
              search: (p: { type?: string; cat?: string; collection?: string }) => ({
                ...p,
                cat: "all",
              }),
            });
          }}
        >
          {t("common.all")}
        </Chip>
        {taxonomy.categories.map((c) => (
          <Chip
            key={c.slug}
            active={cat === c.slug}
            onClick={() => {
              closeGalleryTaxonomyManager();
              navigate({
                to: ".",
                search: (p: { type?: string; cat?: string; collection?: string }) => ({
                  ...p,
                  cat: c.slug,
                }),
              });
            }}
          >
            {state.lang === "fr" ? c.titleFr : c.title}
          </Chip>
        ))}
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        <Chip
          active={collection === "all"}
          onClick={() =>
            navigate({
              to: ".",
              search: (p: { type?: string; cat?: string; collection?: string }) => ({
                ...p,
                collection: "all",
              }),
            })
          }
        >
          {t("common.all")}
        </Chip>
        {taxonomy.collections.map((c) => (
          <Chip
            key={c.slug}
            active={collection === c.slug}
            onClick={() =>
              navigate({
                to: ".",
                search: (p: { type?: string; cat?: string; collection?: string }) => ({
                  ...p,
                  collection: c.slug,
                }),
              })
            }
          >
            {state.lang === "fr" ? c.titleFr : c.title}
          </Chip>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{t("common.empty")}</p>
      ) : (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
          {list.map((g, i) => (
            <button
              key={g.id}
              id={`gallery-${g.id}`}
              onClick={() => setItem(g)}
              className="group relative mb-3 block w-full overflow-hidden rounded-xl border border-border text-left"
            >
              {g.type === "video" && g.mediaUrl ? (
                <video
                  src={g.mediaUrl}
                  poster={g.image}
                  muted
                  playsInline
                  preload="metadata"
                  className={cn(
                    "w-full object-cover transition-transform duration-500 group-hover:scale-105",
                    i % 3 === 0 ? "aspect-3/4" : "aspect-square",
                  )}
                />
              ) : (
                <img
                  src={g.image}
                  alt={g.title}
                  loading="lazy"
                  className={cn(
                    "w-full object-cover transition-transform duration-500 group-hover:scale-105",
                    i % 3 === 0 ? "aspect-3/4" : "aspect-square",
                  )}
                />
              )}
              {g.type === "video" && (
                <span
                  className="absolute inset-0 flex items-center justify-center"
                  aria-hidden="true"
                >
                  <span className="rounded-full bg-background/75 p-2 text-primary">
                    <Play className="size-5 fill-current" />
                  </span>
                </span>
              )}
              <span
                className="absolute right-2 top-2 rounded-full bg-background/85 p-2 text-foreground shadow-md"
                aria-hidden="true"
              >
                <Search className="size-4" />
              </span>
              <div className="absolute inset-x-0 bottom-0 bg-veil p-3 pt-10 text-sm font-medium">
                {g.title}
                <span className="mt-1 block text-xs text-muted-foreground">
                  {t("creation.postedBy", {
                    name: getMember(g.creatorId)?.displayName ?? g.creatorName ?? "—",
                  })}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
      <Dialog open={!!item} onOpenChange={(o) => !o && setItem(null)}>
        <DialogContent className="max-w-3xl">
          {item && (
            <>
              <DialogHeader>
                <DialogTitle>{item.title}</DialogTitle>
              </DialogHeader>
              {item.type === "video" && item.mediaUrl ? (
                <video
                  src={item.mediaUrl}
                  poster={item.image}
                  controls
                  controlsList="nodownload"
                  playsInline
                  className="mx-auto max-h-[55dvh] max-w-full rounded-lg object-contain sm:max-h-[65dvh]"
                />
              ) : (
                <img
                  src={item.image}
                  alt={item.title}
                  className="mx-auto max-h-[55dvh] max-w-full rounded-lg object-contain sm:max-h-[65dvh]"
                />
              )}
              <p className="text-sm text-foreground/85">{item.description}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.creator")}</dt>
                  <dd>{creator ? <MemberName member={creator} /> : (item.creatorName ?? "—")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.tool")}</dt>
                  <dd>{item.tool}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.collection")}</dt>
                  <dd>
                    {taxonomy.collections.find(
                      (collection) => collection.slug === item.collection,
                    )?.[state.lang === "fr" ? "titleFr" : "title"] ?? item.collection}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.created")}</dt>
                  <dd>{fmtDate(item.createdAt, state.lang)}</dd>
                </div>
              </dl>
              {canModerate && (
                <div className="mt-3 max-w-xs">
                  <label className="mb-1 block text-xs text-muted-foreground">
                    {t("gallery.changeCategory")}
                  </label>
                  <Select
                    value={item.category}
                    onValueChange={(value) => void saveCategory(item, value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {taxonomy.categories.map((category) => (
                        <SelectItem key={category.slug} value={category.slug}>
                          {state.lang === "fr" ? category.titleFr : category.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
