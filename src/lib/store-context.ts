import { createContext, useContext } from "react";
import type { Language, Role } from "@/config/app";
import type { Announcement, EventItem, Member, Poll, Post, Purchase } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";

export type State = {
  lang: Language;
  accountId: string | null;
  posts: Post[];
  reacted: string[];
  rsvp: Record<string, "going" | "interested">;
  votes: Record<string, string>;
  polls: Poll[];
  events: EventItem[];
  announcements: Announcement[];
  cart: string[];
  purchases: Purchase[];
  read: string[];
  profiles: Record<string, { displayName?: string; username?: string; bio?: string }>;
  roleOverride: Record<string, Exclude<Role, "visitor">>;
  removed: string[];
  suspended: string[];
  extraMembers: Member[];
  /** Member ids subscribed to the Papyrus newsletter. */
  newsletterSubscribed: string[];
};

export type StoreContextValue = {
  state: State;
  hydrated: boolean;
  update: (fn: (s: State) => State) => void;
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string;
  tx: (en: string, fr: string) => string;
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
