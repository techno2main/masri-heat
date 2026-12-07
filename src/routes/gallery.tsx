import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Play, Search } from "lucide-react";
import { usePublicDataStore } from "@/lib/store/public/public-data-store";
import { pageHead } from "@/lib/format";
import type { GalleryItem } from "@/data/types";
import { GalleryTile } from "@/components/mh/gallery/gallery-tile";
import type { TranslationKey } from "@/i18n/en";
import { PageHeader } from "@/components/mh/layout/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GalleryCollections } from "@/components/mh/gallery/gallery-collections";
import { GalleryFilters } from "@/components/mh/gallery/gallery-filters";
import { GalleryLightbox } from "@/components/mh/gallery/gallery-lightbox";
import { CreationForm, CreationModeration } from "@/components/mh/creations/creation-studio";
import { GalleryTaxonomyManager } from "@/components/mh/gallery/taxonomy-manager";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { closeGalleryTaxonomyManager } from "@/lib/gallery-taxonomy-ui";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { api } from "@/lib/api/client";
import { toast } from "sonner";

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

function Gallery() {
  const { t, gallery, lang, getMember, role, refresh } = usePublicDataStore((store) => ({
    t: store.t,
    gallery: store.state.gallery,
    lang: store.lang,
    getMember: store.getMember,
    role: store.role,
    refresh: store.refresh,
  }));
  const taxonomy = useGalleryTaxonomy("gallery");
  const search = Route.useSearch();
  const type = search.type ?? "all";
  const cat = search.cat ?? "all";
  const collection = search.collection ?? "all";
  const navigate = Route.useNavigate();
  const [item, setItem] = useState<GalleryItem | null>(null);
  const openItem = useCallback((value: GalleryItem) => setItem(value), []);
  const [visibleCount, setVisibleCount] = useState(15);
  const list = gallery.filter(
    (g) =>
      (type === "all" || g.type === type) &&
      (cat === "all" || g.category === cat) &&
      (collection === "all" || g.collection === collection),
  );
  useEffect(() => setVisibleCount(15), [type, cat, collection]);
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
      <GalleryCollections
        collections={taxonomy.collections}
        gallery={gallery}
        lang={lang}
        t={t}
        onSelect={(slug) =>
          navigate({
            to: ".",
            search: (p: { type?: string; cat?: string; collection?: string }) => ({
              ...p,
              collection: slug,
            }),
          })
        }
      />{" "}
      <GalleryFilters
        type={type}
        category={cat}
        collection={collection}
        categories={taxonomy.categories}
        collections={taxonomy.collections}
        lang={lang}
        t={t}
        onType={(value) =>
          navigate({
            to: ".",
            search: (p: { type?: string; cat?: string; collection?: string }) => ({
              ...p,
              type: value,
            }),
          })
        }
        onCategory={(value) => {
          closeGalleryTaxonomyManager();
          navigate({
            to: ".",
            search: (p: { type?: string; cat?: string; collection?: string }) => ({
              ...p,
              cat: value,
            }),
          });
        }}
        onCollection={(value) =>
          navigate({
            to: ".",
            search: (p: { type?: string; cat?: string; collection?: string }) => ({
              ...p,
              collection: value,
            }),
          })
        }
      />{" "}
      {list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{t("common.empty")}</p>
      ) : (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
          {list.slice(0, visibleCount).map((g, i) => (
            <GalleryTile
              key={g.id}
              item={g}
              index={i}
              creatorName={getMember(g.creatorId)?.displayName ?? g.creatorName ?? "—"}
              t={t}
              onOpen={openItem}
            />
          ))}
        </div>
      )}
      {list.length > visibleCount && (
        <div className="mt-5 text-center">
          <Button variant="outline" onClick={() => setVisibleCount((count) => count + 15)}>
            {t("common.loadMore")}
          </Button>
        </div>
      )}
      <GalleryLightbox
        item={item}
        creator={creator}
        categories={taxonomy.categories}
        collections={taxonomy.collections}
        lang={lang}
        canModerate={canModerate}
        t={t}
        onClose={() => setItem(null)}
        onSaveCategory={(target, value) => void saveCategory(target, value)}
      />
    </div>
  );
}
