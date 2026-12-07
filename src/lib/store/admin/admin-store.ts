import type { BadgeCatalogItem, EventItem, Member, Poll } from "@/data/types";
import type { StoreContextValue, State } from "@/lib/store-context";
import { useStoreDomain } from "@/lib/store-context";

export type AdminStore = Pick<
  StoreContextValue,
  "t" | "role" | "isAdmin" | "me" | "update" | "refreshNotificationCounts" | "getMember"
> & {
  lang: State["lang"];
  members: Member[];
  events: EventItem[];
  polls: Poll[];
  homeTabs: string[];
  badgeCatalog: BadgeCatalogItem[];
};

const selectAll = (store: AdminStore) => store;

export function useAdminStore<Selection = AdminStore>(
  selector: (store: AdminStore) => Selection = selectAll as (store: AdminStore) => Selection,
) {
  return useStoreDomain("admin", (snapshot) => selector(snapshot as AdminStore));
}
