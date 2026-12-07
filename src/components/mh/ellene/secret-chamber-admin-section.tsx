import { type StoreContextValue } from "@/lib/store-context";
import { Announcement } from "@/data/types";
import { CreationModeration } from "@/components/mh/creations/creation-studio";
import { GalleryTaxonomyManager } from "@/components/mh/gallery/taxonomy-manager";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { MobileCollapsibleSection } from "@/components/mh/ellene/mobile-collapsible-section";
import { SecretChamberContentManager } from "@/components/mh/ellene/secret-chamber-content-manager";
import { PublishedCreationEditor } from "@/components/mh/ellene/published-creation-editor";

export function SecretChamberAdminSection({
  taxonomy,
  state,
  announcements,
  t,
  refresh,
}: {
  taxonomy: ReturnType<typeof useGalleryTaxonomy>;
  state: Pick<StoreContextValue["state"], "lang" | "sanctuaryCreations">;
  announcements: Announcement[];
  t: StoreContextValue["t"];
  refresh: StoreContextValue["refresh"];
}) {
  return (
    <MobileCollapsibleSection
      title={t("ellene.contentManagement")}
      className="mt-14 space-y-6 border-t border-border pt-8"
    >
      <GalleryTaxonomyManager
        section="sanctuary"
        categories={taxonomy.categories}
        collections={taxonomy.collections}
        onChanged={() => void taxonomy.reload()}
      />
      <SecretChamberContentManager announcements={announcements} refresh={refresh} t={t} />
      <CreationModeration section="sanctuary" onChanged={() => void refresh()} />
      {state.sanctuaryCreations.length > 0 && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <h3 className="font-display text-lg font-semibold text-gold">
            {t("ellene.publishedCreations")}
          </h3>
          <div className="space-y-2">
            {state.sanctuaryCreations.map((creation) => (
              <PublishedCreationEditor
                key={creation.id}
                creation={creation}
                categories={taxonomy.categories}
                collections={taxonomy.collections}
                refresh={refresh}
                t={t}
                lang={state.lang}
              />
            ))}
          </div>
        </div>
      )}
    </MobileCollapsibleSection>
  );
}
