import { useStore } from "@/lib/store-context";
import type { GalleryCategory, GalleryCollection } from "@/data/types";
import { TaxonomyColumnHeaders, TaxonomyEditor, type TaxonomySection } from "./taxonomy-editor";
export function GalleryTaxonomyManager({
  section,
  categories,
  collections = [],
  showCollections = true,
  onChanged,
}: {
  section: TaxonomySection;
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
