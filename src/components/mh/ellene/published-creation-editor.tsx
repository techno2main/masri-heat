import { NativeInput, NativeSelect, NativeTextarea } from "@/components/ui/native-fields";
import { useState } from "react";
import { type StoreContextValue } from "@/lib/store-context";
import { GalleryItem } from "@/data/types";
import { Button } from "@/components/ui/button";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { api } from "@/lib/api/client";
import { toast } from "sonner";
import { contentInputClass } from "@/components/mh/ellene/content-input-class";

export function PublishedCreationEditor({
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
