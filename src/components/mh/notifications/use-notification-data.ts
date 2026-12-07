import { useCallback, useMemo } from "react";
import { Bell, Calendar, Heart, MessageCircle, Shield, Star, Crown, UserPlus } from "lucide-react";
import type { EventItem, NotificationItem } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { needsEventResponse } from "@/lib/events";
import type { PendingModeration, PendingOrder } from "./notification-types";
import type { NotificationRow } from "./notification-types";
const ICONS = {
  post: Bell,
  comment: MessageCircle,
  reaction: Heart,
  event: Calendar,
  announcement: Star,
  premium: Crown,
  member_joined: UserPlus,
};
export function useNotificationData({
  notifications,
  read,
  events,
  moderation,
  orders,
  isPremium,
  t,
}: {
  notifications: NotificationItem[];
  read: string[];
  events: EventItem[];
  moderation: (PendingModeration & { kind: "post" | "comment" })[];
  orders: PendingOrder[];
  isPremium: boolean;
  t: StoreContextValue["t"];
}) {
  const eventActions = useMemo(
    () => events.filter((event) => needsEventResponse(event, isPremium)),
    [events, isPremium],
  );
  const sectionForLink = useCallback(
    (link: string) => {
      const path = new URL(link, window.location.origin).pathname;
      const keys: Record<string, Parameters<StoreContextValue["t"]>[0]> = {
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
      return t(keys[path] ?? "nav.notifications");
    },
    [t],
  );
  const rows = useMemo<NotificationRow[]>(
    () =>
      [
        ...notifications.map((item) => ({
          id: `notification-${item.id}`,
          title: item.text,
          createdAt: item.createdAt,
          link: item.link,
          section: sectionForLink(item.link),
          read: read.includes(item.id),
          notificationId: item.id,
          Icon: ICONS[item.kind],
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
    [notifications, read, eventActions, moderation, orders, sectionForLink, t],
  );
  const categories = useMemo(() => {
    const groups = new Map<string, NotificationRow[]>();
    for (const row of rows) groups.set(row.section, [...(groups.get(row.section) ?? []), row]);
    return [...groups.entries()].sort(
      (a, b) => Date.parse(b[1][0]?.createdAt ?? "") - Date.parse(a[1][0]?.createdAt ?? ""),
    );
  }, [rows]);
  return { eventActions, categories };
}
