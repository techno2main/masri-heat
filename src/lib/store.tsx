import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { APP_CONFIG, type Language, type Role } from "@/config/app";
import { ANNOUNCEMENTS, EVENTS, INITIAL_PURCHASES, MEMBERS, POLLS, POSTS } from "@/data/mock";
import type { Announcement, EventItem, Member, Poll, Post, Purchase } from "@/data/types";
import { en, type TranslationKey } from "@/i18n/en";
import { fr } from "@/i18n/fr";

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
};

const initial = (): State => ({
  lang: APP_CONFIG.defaultLanguage,
  accountId: null,
  posts: POSTS,
  reacted: [],
  rsvp: {},
  votes: {},
  polls: POLLS,
  events: EVENTS,
  announcements: ANNOUNCEMENTS,
  cart: [],
  purchases: INITIAL_PURCHASES,
  read: [],
  profiles: {},
  roleOverride: {},
  removed: [],
  suspended: [],
  extraMembers: [],
});

const dict = { en, fr };

type Ctx = {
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

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(APP_CONFIG.storageKey);
      if (raw) setState({ ...initial(), ...(JSON.parse(raw) as Partial<State>) });
    } catch {
      /* ignore corrupted demo data */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(state));
    } catch {
      /* quota */
    }
    document.documentElement.lang = state.lang;
  }, [state, hydrated]);

  const update = useCallback((fn: (s: State) => State) => setState(fn), []);

  const value = useMemo<Ctx>(() => {
    const members = [...MEMBERS, ...state.extraMembers]
      .filter((m) => !state.removed.includes(m.id))
      .map((m) => ({ ...m, ...state.profiles[m.id], role: state.roleOverride[m.id] ?? m.role }));
    const getMember = (id: string) => members.find((m) => m.id === id);
    const me = state.accountId ? (getMember(state.accountId) ?? null) : null;
    const role: Role = me?.role ?? "visitor";
    const t = (k: TranslationKey, vars?: Record<string, string | number>) => {
      let s = dict[state.lang][k] ?? k;
      if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
      return s;
    };
    return {
      state,
      hydrated,
      update,
      t,
      members,
      getMember,
      me,
      role,
      tx: (e: string, f: string) => (state.lang === "fr" ? f : e),
      isPremium: role === "premium" || role === "admin" || role === "ellene",
      isAdmin: role === "admin" || role === "ellene",
    };
  }, [state, hydrated, update]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export const newId = (p: string) =>
  `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
