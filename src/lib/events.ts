import type { EventItem } from "@/data/types";

export function needsEventResponse(event: EventItem, isPremium: boolean, now = Date.now()) {
  return (
    event.status === "scheduled" &&
    Date.parse(event.date) > now &&
    (!event.premiumOnly || isPremium) &&
    !event.rsvp
  );
}
