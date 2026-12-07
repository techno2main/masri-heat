import type { GalleryItem, Member } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { fmtDate } from "@/lib/format";
import { MemberName } from "@/components/mh/layout/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type TaxonomyItem = { slug: string; title: string; titleFr: string };

export function GalleryLightbox({
  item,
  creator,
  categories,
  collections,
  lang,
  canModerate,
  t,
  onClose,
  onSaveCategory,
}: {
  item: GalleryItem | null;
  creator: Member | undefined;
  categories: TaxonomyItem[];
  collections: TaxonomyItem[];
  lang: string;
  canModerate: boolean;
  t: StoreContextValue["t"];
  onClose: () => void;
  onSaveCategory: (item: GalleryItem, category: string) => void;
}) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] w-[calc(100%-1rem)] overflow-y-auto sm:max-w-3xl">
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
                preload="none"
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
                  {collections.find((collection) => collection.slug === item.collection)?.[
                    lang === "fr" ? "titleFr" : "title"
                  ] ?? item.collection}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("gallery.created")}</dt>
                <dd>{fmtDate(item.createdAt, lang)}</dd>
              </div>
            </dl>
            {canModerate && (
              <div className="mt-3 max-w-xs">
                <label className="mb-1 block text-xs text-muted-foreground">
                  {t("gallery.changeCategory")}
                </label>
                <Select
                  value={item.category}
                  onValueChange={(value) => onSaveCategory(item, value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.slug} value={category.slug}>
                        {lang === "fr" ? category.titleFr : category.title}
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
  );
}
