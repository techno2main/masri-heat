import type { NotificationItem } from "@/data/types";
import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import { fetchEvents, fetchPolls } from "./public-api-utils";

export async function loadPollData(): Promise<Partial<State>> {
  const result = await fetchPolls();
  return result;
}

export async function loadNotificationData(): Promise<Partial<State>> {
  const [page, events, pollState] = await Promise.all([
    api.getPage<NotificationItem>("/notifications?per_page=50"),
    fetchEvents(),
    fetchPolls(),
  ]);
  return {
    notifications: page.data,
    read: page.data.filter((item) => item.readAt).map((item) => item.id),
    events,
    polls: pollState.polls,
    votes: pollState.votes,
    sectionCounts: (page.meta?.["sections"] ?? {}) as Record<string, number>,
    unreadNotifications: Number(page.meta?.["unread"] ?? 0),
  };
}
