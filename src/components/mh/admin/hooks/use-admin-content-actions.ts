import { useCallback, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";
import type { Announcement, BadgeCatalogItem, EventItem, Poll } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import type { AdminStore } from "@/lib/store/admin/admin-store";
import { api, apiErrorText } from "@/lib/api/client";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import type { EventDraft } from "@/components/mh/admin/events/event-create-form";
import type { PollDraft } from "@/components/mh/admin/polls/poll-create-form";
import type { OfficialDraft } from "@/components/mh/admin/publishing/official-publishing-form";

export function useAdminContentActions(
  t: AdminStore["t"],
  update: AdminStore["update"],
  setBadgeCatalog: Dispatch<SetStateAction<string[]>>,
) {
  const confirm = useConfirmAction();
  const updateEvent = useCallback(
    (event: EventItem) =>
      update((current) => ({
        ...current,
        events: current.events.some((item) => item.id === event.id)
          ? current.events.map((item) => (item.id === event.id ? event : item))
          : [event, ...current.events],
      })),
    [update],
  );
  const createEvent = useCallback(
    async (draft: EventDraft) => {
      if (!(await confirm())) return false;
      try {
        const event = await api.post<EventItem>("/events", {
          title: draft.title.trim(),
          description: draft.description || draft.title,
          startsAt: new Date(draft.date).toISOString(),
          durationMin: 60,
          kind: "community",
          mediaId: null,
          premiumOnly: false,
          status: "scheduled",
        });
        updateEvent(event);
        toast.success(t("admin.saved"));
        return true;
      } catch (error) {
        toast.error(apiErrorText(t, error));
        return false;
      }
    },
    [confirm, t, updateEvent],
  );
  const cancelEvent = useCallback(
    async (event: EventItem) => {
      if (!(await confirm({ description: t("admin.confirmCancelEvent"), destructive: true })))
        return;
      try {
        await api.delete(`/events/${event.id}`);
        update((current) => ({
          ...current,
          events: current.events.map((item) =>
            item.id === event.id ? { ...item, status: "cancelled" } : item,
          ),
        }));
        toast.success(t("admin.saved"));
      } catch (error) {
        toast.error(apiErrorText(t, error));
      }
    },
    [confirm, t, update],
  );
  const updatePoll = useCallback(
    (poll: Poll) =>
      update((current) => ({
        ...current,
        polls: current.polls.some((item) => item.id === poll.id)
          ? current.polls.map((item) => (item.id === poll.id ? poll : item))
          : [poll, ...current.polls],
        votes: poll.myVote ? { ...current.votes, [poll.id]: poll.myVote } : current.votes,
      })),
    [update],
  );
  const deletePoll = useCallback(
    (id: string) =>
      update((current) => {
        const votes = { ...current.votes };
        delete votes[id];
        return { ...current, polls: current.polls.filter((poll) => poll.id !== id), votes };
      }),
    [update],
  );
  const createPoll = useCallback(
    async (draft: PollDraft) => {
      if (!(await confirm())) return false;
      const options = draft.options
        .split("\n")
        .map((label) => label.trim())
        .filter(Boolean)
        .map((label) => ({ label }));
      try {
        updatePoll(
          await api.post<Poll>("/polls", {
            question: draft.question.trim(),
            closesAt: new Date(Date.now() + 7 * 864e5).toISOString(),
            options,
            closed: false,
          }),
        );
        toast.success(t("admin.saved"));
        return true;
      } catch (error) {
        toast.error(apiErrorText(t, error));
        return false;
      }
    },
    [confirm, t, updatePoll],
  );
  const saveOfficial = useCallback(
    async (draft: OfficialDraft) => {
      if (!(await confirm())) return false;
      try {
        const announcement = await api.post<Announcement>("/announcements", {
          kind: "announcement",
          title: draft.title,
          body: draft.body,
          mediaId: null,
          publishedOn: new Date().toISOString().slice(0, 10),
          status: "published",
        });
        update((current) => ({
          ...current,
          announcements: [announcement, ...current.announcements],
        }));
        toast.success(t("admin.saved"));
        return true;
      } catch (error) {
        toast.error(apiErrorText(t, error));
        return false;
      }
    },
    [confirm, t, update],
  );
  const saveHomeTabs = useCallback(
    async (tabs: string[]) => {
      try {
        const saved = await api.patch<string[]>("/admin/home-tabs", { tabs });
        update((current) => ({ ...current, homeTabs: saved }));
        toast.success(t("admin.saved"));
      } catch (error) {
        toast.error(apiErrorText(t, error));
      }
    },
    [t, update],
  );
  const updateBadgeCatalog = useCallback(
    (catalog: BadgeCatalogItem[]) => {
      update((current) => ({ ...current, badgeCatalog: catalog }));
      setBadgeCatalog(catalog.filter((item) => item.active).map((item) => item.code));
    },
    [setBadgeCatalog, update],
  );
  return {
    updateEvent,
    createEvent,
    cancelEvent,
    updatePoll,
    deletePoll,
    createPoll,
    saveOfficial,
    saveHomeTabs,
    updateBadgeCatalog,
  };
}
