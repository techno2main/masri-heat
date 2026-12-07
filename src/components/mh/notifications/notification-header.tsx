import { useStore } from "@/lib/store-context";
import { PageHeader } from "@/components/mh/layout/ui";
import { Button } from "@/components/ui/button";
export function NotificationHeader({
  unread,
  pendingActions,
  onMarkAll,
}: {
  unread: number;
  pendingActions: number;
  onMarkAll: () => void;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  return (
    <PageHeader title={t("notif.title")}>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">
          {unread > 0 || pendingActions > 0
            ? t("notif.pendingSummary", { unread, pending: pendingActions })
            : t("notif.empty")}
        </span>
        <Button variant="outline" size="sm" disabled={unread === 0} onClick={onMarkAll}>
          {t("notif.markAll")}
        </Button>
      </div>
    </PageHeader>
  );
}
