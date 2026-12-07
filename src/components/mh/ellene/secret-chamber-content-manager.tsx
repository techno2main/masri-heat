import { type StoreContextValue } from "@/lib/store-context";
import { Announcement } from "@/data/types";
import { SectionTitle } from "@/components/mh/layout/ui";
import { AnnouncementContentManager } from "@/components/mh/ellene/announcement-content-manager";
import { PremiumContentManager } from "@/components/mh/ellene/premium-content-manager";

export function SecretChamberContentManager({
  announcements,
  refresh,
  t,
}: {
  announcements: Announcement[];
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  return (
    <section className="space-y-4 rounded-xl border border-primary/30 bg-card p-4">
      <SectionTitle>{t("ellene.managePageContent")}</SectionTitle>
      <AnnouncementContentManager announcements={announcements} refresh={refresh} t={t} />
      <PremiumContentManager refresh={refresh} t={t} />
    </section>
  );
}
