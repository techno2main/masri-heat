import { useState } from "react";
import { Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, apiErrorText } from "@/lib/api/client";
import { useStore } from "@/lib/store-context";
import type { GalleryCategory, GalleryCollection } from "@/data/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Section = "agora" | "gallery" | "sanctuary";

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function TaxonomyEditor({
  section,
  kind,
  value,
  onChanged,
}: {
  section: Section;
  kind: "categories" | "collections";
  value?: GalleryCategory | GalleryCollection;
  onChanged: () => void;
}) {
  const { t } = useStore();
  const [slug, setSlug] = useState(value?.slug ?? "");
  const [title, setTitle] = useState(value?.title ?? "");
  const [titleFr, setTitleFr] = useState(value?.titleFr ?? "");
  const [description, setDescription] = useState(
    "description" in (value ?? {}) ? (value as GalleryCollection).description : "",
  );
  const [descriptionFr, setDescriptionFr] = useState(
    "descriptionFr" in (value ?? {}) ? (value as GalleryCollection).descriptionFr : "",
  );
  const [busy, setBusy] = useState(false);
  const collection = kind === "collections";
  const save = async () => {
    const key = slugify(slug || title);
    if (!key || !title.trim() || !titleFr.trim()) return;
    setBusy(true);
    try {
      await api.post(`/gallery/${kind}`, {
        section,
        slug: key,
        title: title.trim(),
        titleFr: titleFr.trim(),
        ...(collection ? { description, descriptionFr } : {}),
      });
      toast.success(t("gallery.taxonomySaved"));
      onChanged();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/gallery/${kind}/${encodeURIComponent(slug)}?section=${section}`);
      toast.success(t("gallery.taxonomyDeleted"));
      onChanged();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <Input
          disabled={Boolean(value)}
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder={t("gallery.slug")}
          aria-label={t("gallery.slug")}
        />
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("gallery.nameEn")}
          aria-label={t("gallery.nameEn")}
        />
        <Input
          value={titleFr}
          onChange={(e) => setTitleFr(e.target.value)}
          placeholder={t("gallery.nameFr")}
          aria-label={t("gallery.nameFr")}
        />
      </div>
      {collection && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("gallery.descriptionEn")}
            aria-label={t("gallery.descriptionEn")}
          />
          <Textarea
            value={descriptionFr}
            onChange={(e) => setDescriptionFr(e.target.value)}
            placeholder={t("gallery.descriptionFr")}
            aria-label={t("gallery.descriptionFr")}
          />
        </div>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy || !title.trim() || !titleFr.trim()}
          onClick={() => void save()}
        >
          <Save className="size-4" />
          {t("common.save")}
        </Button>
        {value && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void remove()}>
            <Trash2 className="size-4" />
            {t("common.delete")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function GalleryTaxonomyManager({
  section,
  categories,
  collections = [],
  showCollections = true,
  onChanged,
}: {
  section: Section;
  categories: GalleryCategory[];
  collections?: GalleryCollection[];
  showCollections?: boolean;
  onChanged: () => void;
}) {
  const { t } = useStore();
  return (
    <details className="mb-8 rounded-xl border border-primary/30 bg-card p-5">
      <summary className="cursor-pointer font-display text-xl font-semibold text-gold">
        {t("gallery.manageTaxonomy")}
      </summary>
      <div className={`mt-4 grid gap-6 ${showCollections ? "lg:grid-cols-2" : ""}`}>
        <section className="space-y-3">
          <h3 className="font-semibold">{t("gallery.categories")}</h3>
          <TaxonomyEditor section={section} kind="categories" onChanged={onChanged} />
          {categories.map((category) => (
            <TaxonomyEditor
              key={category.slug}
              section={section}
              kind="categories"
              value={category}
              onChanged={onChanged}
            />
          ))}
        </section>
        {showCollections && (
          <section className="space-y-3">
            <h3 className="font-semibold">{t("gallery.collections")}</h3>
            <TaxonomyEditor section={section} kind="collections" onChanged={onChanged} />
            {collections.map((collection) => (
              <TaxonomyEditor
                key={collection.slug}
                section={section}
                kind="collections"
                value={collection}
                onChanged={onChanged}
              />
            ))}
          </section>
        )}
      </div>
    </details>
  );
}
