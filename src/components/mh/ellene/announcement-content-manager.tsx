import { type StoreContextValue } from "@/lib/store-context";
import { Announcement } from "@/data/types";
import { AnnouncementContentForm } from "@/components/mh/ellene/announcement-content-form";

export function AnnouncementContentManager({
  announcements,
  refresh,
  t,
}: {
  announcements: Announcement[];
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  return (
    <section className="space-y-3">
      <h3 className="font-display text-lg font-semibold text-gold">
        {t("ellene.manageAnnouncements")}
      </h3>
      <AnnouncementContentForm refresh={refresh} t={t} />
      {announcements.map((item) => (
        <AnnouncementContentForm key={item.id} item={item} refresh={refresh} t={t} />
      ))}
    </section>
  );
}
