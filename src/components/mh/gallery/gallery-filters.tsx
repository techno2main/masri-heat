import type { StoreContextValue } from "@/lib/store-context";
import { Chip } from "@/components/mh/gallery/gallery-filter-chip";

type TaxonomyItem = { slug: string; title: string; titleFr: string };

export function GalleryFilters({
  type,
  category,
  collection,
  categories,
  collections,
  lang,
  t,
  onType,
  onCategory,
  onCollection,
}: {
  type: string;
  category: string;
  collection: string;
  categories: TaxonomyItem[];
  collections: TaxonomyItem[];
  lang: string;
  t: StoreContextValue["t"];
  onType: (value: string) => void;
  onCategory: (value: string) => void;
  onCollection: (value: string) => void;
}) {
  return (
    <>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {(["all", "image", "video"] as const).map((value) => (
          <Chip key={value} active={type === value} onClick={() => onType(value)}>
            {value === "all"
              ? t("common.all")
              : t(value === "image" ? "gallery.images" : "gallery.videos")}
          </Chip>
        ))}
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        <Chip active={category === "all"} onClick={() => onCategory("all")}>
          {t("common.all")}
        </Chip>
        {categories.map((item) => (
          <Chip
            key={item.slug}
            active={category === item.slug}
            onClick={() => onCategory(item.slug)}
          >
            {lang === "fr" ? item.titleFr : item.title}
          </Chip>
        ))}
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        <Chip active={collection === "all"} onClick={() => onCollection("all")}>
          {t("common.all")}
        </Chip>
        {collections.map((item) => (
          <Chip
            key={item.slug}
            active={collection === item.slug}
            onClick={() => onCollection(item.slug)}
          >
            {lang === "fr" ? item.titleFr : item.title}
          </Chip>
        ))}
      </div>
    </>
  );
}
