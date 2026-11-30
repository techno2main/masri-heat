import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, Calendar, Crown, Heart, MessageCircle, Star } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { api } from "@/lib/api/client";
import { fmtDateTime, pageHead } from "@/lib/format";
import type { NotificationKind } from "@/data/types";
import { PageHeader } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/confirmation-context";

const ICONS: Record<NotificationKind, typeof Bell> = {
  post: Bell,
  comment: MessageCircle,
  reaction: Heart,
  event: Calendar,
  announcement: Star,
  premium: Crown,
};

export const Route = createFileRoute("/notifications")({
  head: () => pageHead("Notifications", "Your MASRI HEAT notifications."),
  component: Notifications,
});

function Notifications() {
  const { t, state, refresh } = useStore();
  const confirm = useConfirmAction();
  const markRead = async (id: string) => {
    if (!(await confirm())) return;
    void api.post(`/notifications/${id}/read`).then(() => refresh());
  };
  const unread = state.unreadNotifications;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("notif.title")}>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            {unread > 0 ? `${unread} ${t("notif.unread").toLowerCase()}` : t("notif.empty")}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={unread === 0}
            onClick={async () => {
              if (!(await confirm())) return;
              void api.post("/notifications/read-all").then(() => refresh());
            }}
          >
            {t("notif.markAll")}
          </Button>
        </div>
      </PageHeader>
      <ul className="space-y-2">
        {state.notifications.map((n) => {
          const Icon = ICONS[n.kind];
          const isUnread = !state.read.includes(n.id);
          return (
            <li key={n.id}>
              <Link
                to={n.link as "/wall"}
                onClick={() => markRead(n.id)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-4 transition-colors hover:border-primary/60",
                  isUnread
                    ? "border-primary/40 bg-card"
                    : "border-border bg-transparent opacity-75",
                )}
              >
                <span className="rounded-full bg-primary/15 p-2 text-primary">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{n.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t(`notif.kind.${n.kind}`)} · {fmtDateTime(n.createdAt, state.lang)}
                  </p>
                </div>
                {isUnread && (
                  <span
                    className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                    aria-label={t("notif.unread")}
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
