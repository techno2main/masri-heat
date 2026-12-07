import type { Language, Role } from "@/config/app";
import type { Member } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { useStoreDomain } from "@/lib/store-context";

export type NavigationStore = {
  hydrated: boolean;
  lang: Language;
  me: Member | null;
  role: Role;
  isPremium: boolean;
  isAdmin: boolean;
  unread: number;
  sectionCounts: Record<string, number>;
  eventPendingCount: number;
  pollPendingCount: number;
  cartCount: number;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  refreshNotificationCounts: () => Promise<void>;
  logout: () => Promise<void>;
};

const selectAll = (store: NavigationStore) => store;

export function useNavigationStore<Selection = NavigationStore>(
  selector: (store: NavigationStore) => Selection = selectAll as (
    store: NavigationStore,
  ) => Selection,
) {
  return useStoreDomain("navigation", (snapshot) => selector(snapshot as NavigationStore));
}
