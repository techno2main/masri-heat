import { useEffect } from "react";
import type { EventItem } from "@/data/types";
import type { Role } from "@/config/app";
import type { StoreContextValue } from "@/lib/store-context";
import { api } from "@/lib/api/client";

export function useEventLiveRefresh(role: Role, update: StoreContextValue["update"]) {
  useEffect(() => {
    if (role !== "admin" && role !== "ellene") return;
    let active = true;
    let running = false;
    const timer = window.setInterval(() => {
      if (running) return;
      running = true;
      void api
        .getPage<EventItem>("/events?per_page=50")
        .then((response) => {
          if (!active) return;
          const latestById = new Map(response.data.map((event) => [event.id, event]));
          update((current) => ({
            ...current,
            events: current.events.map((event) => {
              const latest = latestById.get(event.id);
              return latest
                ? {
                    ...event,
                    attendees: latest.attendees,
                    interested: latest.interested ?? 0,
                    rsvp: latest.rsvp ?? null,
                  }
                : event;
            }),
          }));
        })
        .catch(() => undefined)
        .finally(() => {
          running = false;
        });
    }, 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [role, update]);
}
