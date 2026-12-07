import type { GalleryItem } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { SectionTitle } from "@/components/mh/layout/ui";

type Collection = { slug: string; title: string; titleFr: string };

export function GalleryCollections({
  collections,
  gallery,
  lang,
  t,
  onSelect,
}: {
  collections: Collection[];
  gallery: GalleryItem[];
  lang: string;
  t: StoreContextValue["t"];
  onSelect: (slug: string) => void;
}) {
  return (
    <section className="mb-8">
      <SectionTitle>{t("gallery.collections")}</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        {collections.map((collection) => {
          const items = gallery.filter((item) => item.collection === collection.slug);
          const cover = items[0];
          const coverSrc = cover?.type === "video" ? (cover.mediaUrl ?? cover.image) : cover?.image;
          return (
            <article
              key={collection.slug}
              className="group relative overflow-hidden rounded-xl gold-frame"
            >
              {coverSrc ? (
                <MediaPreview
                  src={coverSrc}
                  type={cover?.type ?? "image"}
                  poster={cover?.image}
                  alt={cover?.title ?? (lang === "fr" ? collection.titleFr : collection.title)}
                  className="h-32 w-full"
                  mediaClassName="transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="h-32 w-full bg-card" />
              )}
              <button
                type="button"
                onClick={() => onSelect(collection.slug)}
                className="absolute inset-x-0 bottom-0 flex flex-col justify-end bg-veil p-3 pt-10 text-left"
              >
                <span className="font-display font-semibold text-gold">
                  {lang === "fr" ? collection.titleFr : collection.title}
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
  );
}
