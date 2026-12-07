import { useRef, useState } from "react";
import { toast } from "sonner";
import type { EventItem } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import type { ConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { api, apiErrorText } from "@/lib/api/client";

export function useEventRsvp({
  accountId,
  applyRsvp,
  update,
  refreshNotificationCounts,
  confirm,
  t,
}: {
  accountId: string | null;
  applyRsvp: StoreContextValue["applyRsvp"];
  update: StoreContextValue["update"];
  refreshNotificationCounts: StoreContextValue["refreshNotificationCounts"];
  confirm: ConfirmAction;
  t: StoreContextValue["t"];
}) {
  const inFlight = useRef(new Set<string>());
  const [pending, setPending] = useState<Record<string, "going" | "interested" | null>>({});
  const setRsvp = async (event: EventItem, choice: "going" | "interested") => {
    const { id } = event;
    if (inFlight.current.has(id) || !accountId) return;
    inFlight.current.add(id);
    let delta = 0;
    let updated = false;
    try {
      if (!(await confirm())) return;
      const next = event.rsvp === choice ? null : choice;
      delta = !event.rsvp && next ? -1 : event.rsvp && !next ? 1 : 0;
      setPending((current) => ({ ...current, [id]: next }));
      if (delta) {
        update((current) => ({
          ...current,
          sectionCounts: {
            ...current.sectionCounts,
            "/events": Math.max(0, Number(current.sectionCounts["/events"] ?? 0) + delta),
          },
        }));
        updated = true;
      }
      type Reply = { status: "going" | "interested" | null; attendees: number };
      const path = `/events/${id}/rsvp`;
      const saved = next
        ? await api.put<Reply>(path, { status: next })
        : await api.delete<Reply>(path);
      applyRsvp(accountId, id, { rsvp: saved.status, attendees: saved.attendees });
      void refreshNotificationCounts().catch(() => undefined);
      toast.success(t("events.rsvpSaved"));
    } catch (error) {
      if (updated)
        update((current) => ({
          ...current,
          sectionCounts: {
            ...current.sectionCounts,
            "/events": Math.max(0, Number(current.sectionCounts["/events"] ?? 0) - delta),
          },
        }));
      toast.error(apiErrorText(t, error));
    } finally {
      inFlight.current.delete(id);
      setPending((current) => {
        const result = { ...current };
        delete result[id];
        return result;
      });
    }
  };
  return { pending, setRsvp };
}
