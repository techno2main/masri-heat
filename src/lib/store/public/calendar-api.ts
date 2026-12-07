import type { State } from "@/lib/store-context";
import { fetchEvents } from "./public-api-utils";

export async function loadCalendarData(): Promise<Partial<State>> {
  return { events: await fetchEvents() };
}
