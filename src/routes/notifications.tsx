import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { useNotificationData } from "@/components/mh/notifications/use-notification-data";
import type {
  PendingModeration,
  PendingOrder,
} from "@/components/mh/notifications/notification-types";
import { NotificationHeader } from "@/components/mh/notifications/notification-header";
import { NotificationCategoryList } from "@/components/mh/notifications/notification-category-list";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";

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

  const markAllRead = async () => {
    if (!(await confirm())) return;
    try {
      await api.post("/notifications/read-all");
      await refresh();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };
  const unread = state.unreadNotifications;
  const { eventActions, categories } = useNotificationData({
    notifications: state.notifications,
    read: state.read,
    events: state.events,
    moderation,
    orders,
    isPremium,
    t,
  });
  const moderationCount = isAdmin ? Number(state.sectionCounts["adminModeration"] ?? 0) : 0;
  const orderCount = isAdmin ? Number(state.sectionCounts["adminOrders"] ?? 0) : 0;
  const pendingActions = eventActions.length + moderationCount + orderCount;

  return (
    <div className="w-full">
      <NotificationHeader unread={unread} pendingActions={pendingActions} onMarkAll={markAllRead} />

      <NotificationCategoryList
        categories={categories}
        openCategory={openCategory}
        setOpenCategory={setOpenCategory}
        onMarkRead={markRead}
        lang={state.lang}
      />
    </div>
  );
}
