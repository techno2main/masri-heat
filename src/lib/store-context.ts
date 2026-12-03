import { createContext, useContext } from "react";
import type { Language, Role } from "@/config/app";
import type {
  Announcement,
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

export const StoreContext = createContext<StoreContextValue | null>(null);

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
