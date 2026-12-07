import type { StoreContextValue, State } from "@/lib/store-context";
import { useStoreDomain } from "@/lib/store-context";

export type BazaarStore = Pick<StoreContextValue, "t" | "me" | "update" | "refresh"> & {
  lang: State["lang"];
  state: Pick<State, "products" | "cart" | "purchases">;
};

const selectAll = (store: BazaarStore) => store;

export function useBazaarStore<Selection = BazaarStore>(
  selector: (store: BazaarStore) => Selection = selectAll as (store: BazaarStore) => Selection,
) {
  return useStoreDomain("bazaar", (snapshot) => selector(snapshot as BazaarStore));
}
