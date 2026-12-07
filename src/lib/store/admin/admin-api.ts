import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import type { HomePayload } from "../store-types";
import { fetchEvents, fetchPolls } from "../public/public-api-utils";

export async function loadAdminTabData(tab: string): Promise<Partial<State>> {
  if (tab === "events") return { events: await fetchEvents() };
  if (tab === "polls") return fetchPolls();
  if (tab === "home" || tab === "stats") {
    const home = await api.get<HomePayload>("/home");
    return {
      ...(tab === "home" ? { homeTabs: home.homeTabs ?? ["wall", "ellene"] } : {}),
      ...(tab === "stats" ? { communityStats: home.stats } : {}),
    };
  }
  return {};
}
