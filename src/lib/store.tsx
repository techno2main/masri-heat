import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { APP_CONFIG, type Role } from "@/config/app";
import {
  ANNOUNCEMENTS,
  EVENTS,
  INITIAL_NEWSLETTER_SUBSCRIBERS,
  INITIAL_PURCHASES,
  MEMBERS,
  POLLS,
  POSTS,
} from "@/data/mock";
import { en, type TranslationKey } from "@/i18n/en";
import { fr } from "@/i18n/fr";
import { StoreContext, type State, type StoreContextValue } from "./store-context";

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
  newsletterSubscribed: INITIAL_NEWSLETTER_SUBSCRIBERS,
});

const dict = { en, fr };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(APP_CONFIG.storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<State>;
        setState({ ...initial(), ...saved });
      }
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

  const value = useMemo<StoreContextValue>(() => {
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
