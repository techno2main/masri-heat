import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { ErrorScreen } from "@/components/mh/feedback/error-screen";
import type { PageError } from "@/lib/error-page";
import type { Role } from "@/config/app";
import type { EventItem, Member } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import {
  configureLanguageRegistry,
  getLanguageCodes,
  languageStorageKey,
  preferredLanguage,
  translate,
} from "@/i18n/languages";
import {
  StoreContext,
  type State,
  type StoreContextValue,
  type StoreSource,
} from "./store-context";
import { createStoreDomains, createStoreSource } from "./store/store-domains";
import { useProviderActions } from "./store/provider-actions";
import { emptyState } from "./store/provider-state";
import {
  loadLanguageRegistry,
  readLocalString,
  persistLanguageRegistry,
} from "./store/store-storage";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => {
    loadLanguageRegistry();
    return emptyState(preferredLanguage(readLocalString(languageStorageKey)));
  });
  const [failure, setFailure] = useState<PageError | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const { pathname } = useLocation();
  const isPublicRoute =
    pathname === "/login" || pathname === "/join" || pathname === "/reset-password";
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const sessionChecked = useRef(false);
  const sessionMember = useRef<Member | null>(null);
  const authVersion = useRef(0);
  const eventVersions = useRef(new Map<string, number>());
  const sourceRef = useRef<StoreSource | null>(null);
  if (!sourceRef.current) sourceRef.current = createStoreSource();
  const source = sourceRef.current;
  const membersRef = useRef(state.membersData);
  membersRef.current = state.membersData;
  const getMember = useCallback(
    (id: string) => membersRef.current.find((member) => member.id === id),
    [],
  );
  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      let text = translate(state.lang, key);
      if (vars)
        for (const [name, replacement] of Object.entries(vars))
          text = text.replace(`{${name}}`, String(replacement));
      return text;
    },
    [state.lang],
  );

  const applyRsvp = useCallback(
    (accountId: string, id: string, result: Pick<EventItem, "rsvp" | "attendees">) => {
      eventVersions.current.set(id, (eventVersions.current.get(id) ?? 0) + 1);
      setState((current) =>
        current.accountId !== accountId
          ? current
          : {
              ...current,
              events: current.events.map((event) =>
                event.id === id ? { ...event, ...result } : event,
              ),
            },
      );
    },
    [],
  );

  const {
    refresh,
    refreshNotificationCounts,
    loadNewsletter,
    login,
    logout,
    register,
    verifyInvitation,
  } = useProviderActions({
    pathname: pathnameRef,
    sessionChecked,
    sessionMember,
    authVersion,
    eventVersions,
    setState,
    setHydrated,
    setFailure,
    emptyState,
    newsletterDetails: state.newsletterDetails,
  });

  useEffect(() => {
    if (isPublicRoute) {
      setHydrated(true);
      return;
    }
    void refresh().catch(() => undefined);
  }, [isPublicRoute, pathname, refresh]);

  useEffect(() => {
    const refreshLanguages = (event: Event) => {
      if (event.type === "storage") loadLanguageRegistry();
      else persistLanguageRegistry();
      const codes = new Set(getLanguageCodes());
      setState((current) => ({
        ...current,
        lang: codes.has(current.lang) ? current.lang : preferredLanguage(),
      }));
    };
    window.addEventListener("mh-language-config-changed", refreshLanguages);
    window.addEventListener("storage", refreshLanguages);
    return () => {
      window.removeEventListener("mh-language-config-changed", refreshLanguages);
      window.removeEventListener("storage", refreshLanguages);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(languageStorageKey, state.lang);
    } catch {
      /* Optional storage. */
    }
    document.documentElement.lang = state.lang;
  }, [state.lang, hydrated]);

  const update = useCallback((fn: (value: State) => State) => setState(fn), []);
  const value = useMemo<StoreContextValue>(() => {
    const members = state.membersData;
    const me = state.accountId
      ? (members.find((member) => member.id === state.accountId) ?? null)
      : null;
    const role: Role = me?.role ?? "visitor";
    return {
      state,
      hydrated,
      applyRsvp,
      update,
      refresh,
      refreshNotificationCounts,
      loadNewsletter,
      login,
      logout,
      register,
      verifyInvitation,
      t,
      members,
      getMember,
      me,
      role,
      isPremium: role === "premium" || role === "admin" || role === "ellene",
      isAdmin: role === "admin" || role === "ellene",
    };
  }, [
    state,
    hydrated,
    applyRsvp,
    update,
    refresh,
    refreshNotificationCounts,
    loadNewsletter,
    login,
    logout,
    register,
    verifyInvitation,
    t,
    getMember,
  ]);

  source.publish(value, createStoreDomains(value));
  useEffect(() => source.emit(), [source, value]);
  if (failure && !isPublicRoute) return <ErrorScreen code={failure} language={state.lang} />;
  return <StoreContext.Provider value={source}>{children}</StoreContext.Provider>;
}
