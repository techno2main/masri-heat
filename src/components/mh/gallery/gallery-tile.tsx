import { memo } from "react";
import { Play, Search } from "lucide-react";
import type { GalleryItem } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { cn } from "@/lib/utils";
export const GalleryTile = memo(function GalleryTile({
  item,
  index,
  creatorName,
  t,
  onOpen,
}: {
  item: GalleryItem;
  index: number;
  creatorName: string;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  onOpen: (item: GalleryItem) => void;
}) {
  return (
    <button
      id={`gallery-${item.id}`}
      onClick={() => onOpen(item)}
      className="group relative mb-3 block w-full overflow-hidden rounded-xl border border-border text-left"
    >
      <img
        src={item.image}
        alt={item.title}
        width={400}
        height={index % 3 === 0 ? 533 : 400}
        loading="lazy"
        decoding="async"
        className={cn(
          "w-full object-cover transition-transform duration-500 group-hover:scale-105",
          index % 3 === 0 ? "aspect-3/4" : "aspect-square",
        )}
      />
      {item.type === "video" && (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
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
        {item.title}
        <span className="mt-1 block text-xs text-muted-foreground">
          {t("creation.postedBy", { name: creatorName })}
        </span>
      </div>
    </button>
  );
});
