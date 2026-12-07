import { createContext, useCallback, useContext, useRef, useSyncExternalStore } from "react";
import type { Language, Role } from "@/config/app";
import type {
  Announcement,
  BadgeCatalogItem,
  EventItem,
  GalleryItem,
  Member,
  Newsletter,
  NotificationItem,
  Poll,
  Post,
  PremiumItem,
  Product,
  Purchase,
} from "@/data/types";
import type { TranslationKey } from "@/i18n/en";

export type State = {
  lang: Language;
  accountId: string | null;
  posts: Post[];
  reacted: string[];
  votes: Record<string, string>;
  polls: Poll[];
  events: EventItem[];
  announcements: Announcement[];
  cart: string[];
  purchases: Purchase[];
  read: string[];
  membersData: Member[];
  /** Member ids subscribed to the Papyrus newsletter. */
  newsletterSubscribed: string[];
  gallery: GalleryItem[];
  sanctuaryCreations: GalleryItem[];
  premium: PremiumItem[];
  products: Product[];
  newsletters: Newsletter[];
  notifications: NotificationItem[];
  communityStats: { members: number; postsThisWeek: number; countries: number };
  sectionCounts: Record<string, number>;
  unreadNotifications: number;
  newsletterSubscribers: number;
  premiumPlans: { monthly: number; annual: number; monthlyActive: boolean; annualActive: boolean };
  homeTabs: string[];
  badgeCatalog: BadgeCatalogItem[];
};

export type StoreContextValue = {
  state: State;
  hydrated: boolean;
  applyRsvp: (accountId: string, id: string, result: Pick<EventItem, "rsvp" | "attendees">) => void;
  update: (fn: (s: State) => State) => void;
  refresh: () => Promise<void>;
  refreshNotificationCounts: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (input: {
    code: string;
    name: string;
    email: string;
    country: string;
    password: string;
  }) => Promise<void>;
  verifyInvitation: (
    code: string,
  ) => Promise<{ valid: boolean; remainingUses: number | null; recipientEmail: string | null }>;
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string;
  members: Member[];
  getMember: (id: string) => Member | undefined;
  me: Member | null;
  role: Role;
  isPremium: boolean;
  isAdmin: boolean;
};

export type StoreSource = {
  snapshot: StoreContextValue;
  subscribe: (listener: () => void) => () => void;
  emit: () => void;
};

export const StoreContext = createContext<StoreSource | null>(null);

function shallowEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object")
    return false;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  const rightRecord = right as Record<string, unknown>;
  return leftKeys.every((key) => {
    const leftValue = (left as Record<string, unknown>)[key];
    const rightValue = rightRecord[key];
    if (Object.is(leftValue, rightValue)) return true;
    if (
      leftValue &&
      rightValue &&
      typeof leftValue === "object" &&
      typeof rightValue === "object" &&
      !Array.isArray(leftValue) &&
      !Array.isArray(rightValue)
    )
      return shallowEqual(leftValue, rightValue);
    return false;
  });
}

const selectAll = (value: StoreContextValue) => value;

/** Subscribe to only the store values a component renders. */
export function useStore<Selection = StoreContextValue>(
  selector: (value: StoreContextValue) => Selection = selectAll as (
    value: StoreContextValue,
  ) => Selection,
) {
  const source = useContext(StoreContext);
  if (!source) throw new Error("useStore must be used inside StoreProvider");

  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const cachedSelection = useRef<{ source: StoreSource; value: Selection } | null>(null);
  const getSnapshot = useCallback(() => {
    const next = selectorRef.current(source.snapshot);
    const cached = cachedSelection.current;
    if (cached?.source === source && shallowEqual(cached.value, next)) return cached.value;
    cachedSelection.current = { source, value: next };
    return next;
  }, [source]);

  return useSyncExternalStore(source.subscribe, getSnapshot, getSnapshot);
}
