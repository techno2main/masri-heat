import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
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

const TAXONOMY_ROW_COLUMNS = "md:grid-cols-[repeat(3,minmax(0,1fr))_13.5rem]";

function TaxonomyColumnHeaders({ collection = false }: { collection?: boolean }) {
  const t = useStore((store) => store.t);
  return (
    <>
      <div
        className={`grid gap-2 rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary ${TAXONOMY_ROW_COLUMNS}`}
      >
        <span>{t("gallery.nameEn")}</span>
        <span>{t("gallery.nameFr")}</span>
        <span>{t("gallery.slug")}</span>
        <span className="md:text-right">{t("gallery.actions")}</span>
      </div>
      {collection && (
        <div className="grid gap-2 rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary sm:grid-cols-2">
          <span>{t("gallery.descriptionEn")}</span>
          <span>{t("gallery.descriptionFr")}</span>
        </div>
      )}
    </>
  );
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
  const t = useStore((store) => store.t);
  const [slug, setSlug] = useState(value?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(false);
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
        ...(value && !collection ? { previousSlug: value.slug } : {}),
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
      await api.delete(
        `/gallery/${kind}/${encodeURIComponent(value?.slug ?? slug)}?section=${section}`,
      );
      toast.success(t("gallery.taxonomyDeleted"));
      onChanged();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className={`space-y-2 rounded-lg border p-3 ${
        value ? "border-border" : "border-primary/40 bg-primary/5"
      }`}
    >
      {!value && (
        <p className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Plus aria-hidden="true" className="size-4" />
          {t(collection ? "gallery.addCollection" : "gallery.addCategory")}
        </p>
      )}
      <div className={`grid gap-2 ${TAXONOMY_ROW_COLUMNS}`}>
        <Input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!slugEdited && (!collection || !value)) setSlug(slugify(e.target.value));
          }}
          placeholder={t("gallery.nameEn")}
          aria-label={t("gallery.nameEn")}
        />
        <Input
          value={titleFr}
          onChange={(e) => setTitleFr(e.target.value)}
          placeholder={t("gallery.nameFr")}
          aria-label={t("gallery.nameFr")}
        />
        <Input
          disabled={collection}
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value);
            setSlugEdited(Boolean(e.target.value.trim()));
          }}
          placeholder={t("gallery.slug")}
          aria-label={t("gallery.slug")}
        />
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <Button
            size="sm"
            disabled={busy || !title.trim() || !titleFr.trim()}
            onClick={() => void save()}
          >
            {value ? <Save className="size-4" /> : <Plus className="size-4" />}
            {t(value ? "common.save" : "gallery.add")}
          </Button>
          {value && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void remove()}>
              <Trash2 className="size-4" />
              {t("common.delete")}
            </Button>
          )}
        </div>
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
  const t = useStore((store) => store.t);
  return (
    <details
      data-gallery-taxonomy-manager
      className="mb-8 rounded-xl border border-primary/30 bg-card p-5"
    >
      <summary className="cursor-pointer font-display text-xl font-semibold text-gold">
        {t("gallery.manageTaxonomy")}
      </summary>
      <div className={`mt-4 grid gap-6 ${showCollections ? "lg:grid-cols-2" : ""}`}>
        <section className="space-y-3">
          <h3 className="font-semibold">{t("gallery.categories")}</h3>
          <TaxonomyColumnHeaders />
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
            <TaxonomyColumnHeaders collection />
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
