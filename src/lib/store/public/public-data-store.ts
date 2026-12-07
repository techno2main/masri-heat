import type { StoreContextValue, State } from "@/lib/store-context";
import { useStoreDomain } from "@/lib/store-context";

export type PublicState = Pick<
  State,
  | "posts"
  | "accountId"
  | "reacted"
  | "votes"
  | "polls"
  | "events"
  | "announcements"
  | "read"
  | "membersData"
  | "newsletterSubscribed"
  | "gallery"
  | "sanctuaryCreations"
  | "premium"
  | "newsletters"
  | "newsletterDetails"
  | "notifications"
  | "communityStats"
  | "newsletterSubscribers"
  | "premiumPlans"
  | "homeTabs"
  | "badgeCatalog"
>;
export type PublicDataStore = Pick<
  StoreContextValue,
  | "t"
  | "members"
  | "getMember"
  | "me"
  | "role"
  | "isPremium"
  | "applyRsvp"
  | "update"
  | "refresh"
  | "refreshNotificationCounts"
> & { lang: State["lang"]; state: PublicState };

const selectAll = (store: PublicDataStore) => store;

export function usePublicDataStore<Selection = PublicDataStore>(
  selector: (store: PublicDataStore) => Selection = selectAll as (
    store: PublicDataStore,
  ) => Selection,
) {
  return useStoreDomain("public", (snapshot) => selector(snapshot as PublicDataStore));
}
