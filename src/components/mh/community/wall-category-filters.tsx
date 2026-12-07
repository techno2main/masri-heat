import type { GalleryCategory } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { cn } from "@/lib/utils";

export function WallCategoryFilters({
  cat,
  categories,
  lang,
  t,
  onSelect,
}: {
  cat: string;
  categories: GalleryCategory[];
  lang: string;
  t: StoreContextValue["t"];
  onSelect: (category: string) => void;
}) {
  return (
    <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
      {(["all", ...categories.map((category) => category.slug)] as const).map((value) => (
        <button
          key={value}
          onClick={() => onSelect(value)}
          className={cn(
            "shrink-0 rounded-full border px-3 py-1 text-sm transition-colors",
            cat === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {value === "all"
            ? t("common.all")
            : (categories.find((item) => item.slug === value)?.[
                lang === "fr" ? "titleFr" : "title"
              ] ?? value)}
        </button>
      ))}
    </div>
  );
}
