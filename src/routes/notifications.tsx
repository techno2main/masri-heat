import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Crown,
  Heart,
  MessageCircle,
  Shield,
  Star,
  UserPlus,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDateTime, pageHead } from "@/lib/format";
import type { NotificationKind } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { PageHeader } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { needsEventResponse } from "@/lib/events";

const ICONS: Record<NotificationKind, typeof Bell> = {
  post: Bell,
  comment: MessageCircle,
  reaction: Heart,
  event: Calendar,
  announcement: Star,
  premium: Crown,
  member_joined: UserPlus,
};

type PendingOrder = {
  id: string;
  member: { displayName: string };
  placedAt: string;
  paymentStatus: string;
  fulfillmentStatus: string;
};
type PendingModeration = { id: string; text: string; createdAt: string; authorName: string };

export const Route = createFileRoute("/notifications")({
  head: () => pageHead("The Royal Decrees", "Your MASRI HEAT notifications."),
  component: Notifications,
});

function Notifications() {
  const { t, state, refresh, isPremium, isAdmin } = useStore((store) => ({
    t: store.t,
    refresh: store.refresh,
    isPremium: store.isPremium,
    isAdmin: store.isAdmin,
    state: {
      events: store.state.events,
      lang: store.state.lang,
      notifications: store.state.notifications,
      read: store.state.read,
      sectionCounts: store.state.sectionCounts,
      unreadNotifications: store.state.unreadNotifications,
    },
  }));
  const confirm = useConfirmAction();
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [orders, setOrders] = useState<PendingOrder[]>([]);
  const [moderation, setModeration] = useState<
    (PendingModeration & { kind: "post" | "comment" })[]
  >([]);
  const markRead = async (id: string) => {
    try {
      await api.post(`/notifications/${id}/read`);
      await refresh();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };
  useEffect(() => {
    if (!isAdmin) return;
    void Promise.all([
      api.getPage<PendingOrder>("/admin/orders?payment_status=paid&per_page=100"),
      api.getPage<PendingModeration>("/admin/moderation/posts?status=pending&per_page=100"),
      api.getPage<PendingModeration>(
        "/admin/moderation/comments?module=wall&status=pending&per_page=100",
      ),
    ])
      .then(([ordersPage, postsPage, commentsPage]) => {
        setOrders(ordersPage.data.filter((order) => order.fulfillmentStatus !== "completed"));
        setModeration(
          [
            ...postsPage.data.map((item) => ({ ...item, kind: "post" as const })),
            ...commentsPage.data.map((item) => ({ ...item, kind: "comment" as const })),
          ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
        );
      })
      .catch(() => {
        setOrders([]);
        setModeration([]);
      });
  }, [isAdmin]);

  const unread = state.unreadNotifications;
  const eventActions = state.events.filter((event) => needsEventResponse(event, isPremium));
  const moderationCount = isAdmin ? Number(state.sectionCounts["adminModeration"] ?? 0) : 0;
  const orderCount = isAdmin ? Number(state.sectionCounts["adminOrders"] ?? 0) : 0;
  const pendingActions = eventActions.length + moderationCount + orderCount;
  const sectionForLink = useCallback(
    (link: string) => {
      const path = new URL(link, window.location.origin).pathname;
      const keyByPath: Record<string, TranslationKey> = {
        "/": "nav.home",
        "/wall": "nav.wall",
        "/members": "nav.members",
        "/events": "nav.events",
        "/admin": "nav.admin",
        "/ellene": "nav.ellene",
        "/sanctuary": "nav.ellene",
        "/membership": "nav.membership",
        "/shop": "nav.shop",
        "/oracle": "nav.oracle",
        "/notifications": "nav.notifications",
      };
      return t(keyByPath[path] ?? "nav.notifications");
    },
    [t],
  );
  const rows = useMemo(
    () =>
      [
        ...state.notifications.map((notification) => ({
          id: `notification-${notification.id}`,
          title: notification.text,
          createdAt: notification.createdAt,
          link: notification.link,
          section: sectionForLink(notification.link),
          read: state.read.includes(notification.id),
          notificationId: notification.id,
          Icon: ICONS[notification.kind],
        })),
        ...eventActions.map((event) => ({
          id: `event-response-${event.id}`,
          title: event.title,
          createdAt: event.date,
          link: `/events#event-${event.id}`,
          section: t("nav.events"),
          read: false,
          Icon: Calendar,
        })),
        ...moderation.map((item) => {
          const query = new URLSearchParams({
            tab: "moderation",
            status: "pending",
            kind: item.kind,
            focus: item.id,
          });
          return {
            id: `admin-moderation-${item.kind}-${item.id}`,
            title: t("notif.pendingModerationItem", {
              name: item.authorName,
              content: item.text.slice(0, 90),
            }),
            createdAt: item.createdAt,
            link: `/admin?${query}`,
            section: t("nav.admin"),
            read: false,
            Icon: Shield,
          };
        }),
        ...orders.map((order) => ({
          id: `admin-order-${order.id}`,
          title: t("notif.pendingOrderItem", { name: order.member.displayName }),
          createdAt: order.placedAt,
          link: `/admin?tab=shop&order=${encodeURIComponent(order.id)}`,
          section: t("nav.admin"),
          read: false,
          Icon: Shield,
        })),
      ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [state.notifications, state.read, eventActions, moderation, orders, sectionForLink, t],
  );

  const categories = useMemo(() => {
    const groups = new Map<string, typeof rows>();
    for (const row of rows) groups.set(row.section, [...(groups.get(row.section) ?? []), row]);
    return [...groups.entries()].sort(
      (a, b) => Date.parse(b[1][0]?.createdAt ?? "") - Date.parse(a[1][0]?.createdAt ?? ""),
    );
  }, [rows]);

  return (
    <div className="w-full">
      <PageHeader title={t("notif.title")}>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            {unread > 0 || pendingActions > 0
              ? t("notif.pendingSummary", { unread, pending: pendingActions })
              : t("notif.empty")}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={unread === 0}
            onClick={async () => {
              if (!(await confirm())) return;
              try {
                await api.post("/notifications/read-all");
                await refresh();
              } catch (error) {
                toast.error(apiErrorText(t, error));
              }
            }}
          >
            {t("notif.markAll")}
          </Button>
        </div>
      </PageHeader>
      <div className="space-y-3">
        {categories.map(([category, items]) => {
          const expanded = openCategory === category;
          const unreadCount = items.filter(
            (item) => item.read === false && "notificationId" in item,
          ).length;
          return (
            <section
              key={category}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpenCategory(expanded ? null : category)}
                className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
              >
                <span className="min-w-0 flex-1 font-semibold">{category}</span>
                <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs text-primary">
                  {items.length}
                </span>
                {unreadCount > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {t("notif.unreadCount", { n: unreadCount })}
                  </span>
                )}
                <ChevronDown
                  className={cn("size-4 transition-transform", expanded && "rotate-180")}
                />
              </button>
              {expanded && (
                <ul className="space-y-2 border-t border-border p-3">
                  {items.map((item) => {
                    const url = new URL(item.link, window.location.origin);
                    const Icon = item.Icon;
                    const isUnread = !item.read;
                    return (
                      <li key={item.id}>
                        <a
                          href={`${url.pathname}${url.search}${url.hash}`}
                          onClick={() => {
                            if (
                              isUnread &&
                              "notificationId" in item &&
                              typeof item.notificationId === "string"
                            )
                              void markRead(item.notificationId);
                          }}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border p-4 transition-colors hover:border-primary/60",
                            isUnread
                              ? "border-primary/40 bg-background"
                              : "border-border bg-transparent opacity-80",
                          )}
                        >
                          <span className="rounded-full bg-primary/15 p-2 text-primary">
                            <Icon className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm">{item.title}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {fmtDateTime(item.createdAt, state.lang)}
                            </p>
                          </div>
                          {item.read ? (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Check className="size-3" />
                              {t("notif.read")}
                            </span>
                          ) : (
                            isUnread && (
                              <span
                                className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                                aria-label={t("notif.unread")}
                              />
                            )
                          )}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
