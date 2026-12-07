import { serviceFailure } from "@/lib/service-failure";
import { ErrorScreen } from "@/components/mh/error-screen";
import type { PageError } from "@/lib/error-page";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { APP_CONFIG, type Role } from "@/config/app";
import type { TranslationKey } from "@/i18n/en";
import {
  preferredLanguage,
  languageStorageKey,
  languageConfigStorageKey,
  translationStorageKey,
  translationModifiedStorageKey,
  getLanguageCodes,
  configureLanguageRegistry,
  getLanguageRegistrySnapshot,
  translate,
} from "@/i18n/languages";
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
import { withMemberAvatar } from "@/data/member-avatars";
import { api, ApiError, setCsrfToken } from "@/lib/api/client";
import {
  StoreContext,
  type State,
  type StoreContextValue,
  type StoreSource,
} from "./store-context";

type AuthPayload = { member: Member; csrfToken: string; unreadNotifications: number };
type HomePayload = {
  stats: { members: number; postsThisWeek: number; countries: number };
  posts: Post[];
  announcements: Announcement[];
  events: EventItem[];
  gallery: GalleryItem[];
  premium: PremiumItem[];
  homeTabs?: string[];
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readLocalString(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function loadLanguageRegistry() {
  configureLanguageRegistry({
    settings: readLocalJson(languageConfigStorageKey, {}),
    translations: readLocalJson(translationStorageKey, {}),
    modified: readLocalJson(translationModifiedStorageKey, {}),
  });
}

function persistLanguageRegistry() {
  try {
    const snapshot = getLanguageRegistrySnapshot();
    localStorage.setItem(languageConfigStorageKey, JSON.stringify(snapshot.settings));
    localStorage.setItem(translationStorageKey, JSON.stringify(snapshot.translations));
    localStorage.setItem(translationModifiedStorageKey, JSON.stringify(snapshot.modified));
  } catch {
    /* Storage is optional in the demo. */
  }
}

const initial = (): State => ({
  lang: APP_CONFIG.defaultLanguage,
  accountId: null,
  posts: [],
  reacted: [],
  votes: {},
  polls: [],
  events: [],
  announcements: [],
  cart: [],
  purchases: [],
  read: [],
  membersData: [],
  newsletterSubscribed: [],
  gallery: [],
  sanctuaryCreations: [],
  premium: [],
  homeTabs: ["wall", "ellene"],
  badgeCatalog: [],
  products: [],
  newsletters: [],
  notifications: [],
  communityStats: { members: 0, postsThisWeek: 0, countries: 0 },
  sectionCounts: {},
  unreadNotifications: 0,
  newsletterSubscribers: 0,
  premiumPlans: { ...APP_CONFIG.premiumPlans, monthlyActive: false, annualActive: false },
});

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => {
    loadLanguageRegistry();
    return { ...initial(), lang: preferredLanguage(readLocalString(languageStorageKey)) };
  });
  const [failure, setFailure] = useState<PageError | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const { pathname } = useLocation();
  const isPublicRoute = pathname === "/login" || pathname === "/join";
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const previousPathnameRef = useRef(pathname);

  const eventVersions = useRef(new Map<string, number>());
  const storeSourceRef = useRef<StoreSource | null>(null);
  if (!storeSourceRef.current) {
    const listeners = new Set<() => void>();
    storeSourceRef.current = {
      snapshot: null as unknown as StoreContextValue,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      emit: () => listeners.forEach((listener) => listener()),
    };
  }
  const storeSource = storeSourceRef.current;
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
  const refresh = useCallback(async () => {
    const versions = new Map(eventVersions.current);
    try {
      const auth = await api.get<AuthPayload>("/auth/me");
      setCsrfToken(auth.csrfToken);
      if (pathnameRef.current === "/admin") {
        const [home, events, polls, notifications, cart, badgeCatalog] = await Promise.all([
          api.get<HomePayload>("/home"),
          api.getPage<EventItem>("/events?per_page=50"),
          api.get<Poll[]>("/polls"),
          api.getPage<NotificationItem>("/notifications?per_page=1"),
          api.get<{ items: { product: Product; quantity: number }[] }>("/cart"),
          api.get<BadgeCatalogItem[]>("/badges"),
        ]);
        const eventRows = [...events.data];
        for (let page = 2; page <= Number(events.meta?.["totalPages"] ?? 1); page++) {
          const next = await api.getPage<EventItem>(`/events?per_page=50&page=${page}`);
          eventRows.push(...next.data);
        }
        const latestVersions = new Map(eventVersions.current);
        setFailure(null);
        setState((current) => ({
          ...current,
          accountId: auth.member.id,
          membersData:
            current.accountId === auth.member.id && current.membersData.length > 0
              ? current.membersData
              : [withMemberAvatar(auth.member)],
          events: eventRows.map((event) => {
            if (
              current.accountId === auth.member.id &&
              versions.get(event.id) !== latestVersions.get(event.id)
            ) {
              const saved = current.events.find((item) => item.id === event.id);
              if (saved) return { ...event, rsvp: saved.rsvp ?? null, attendees: saved.attendees };
            }
            return event;
          }),
          polls,
          votes: Object.fromEntries(
            polls.flatMap((poll) => (poll.myVote ? [[poll.id, poll.myVote]] : [])),
          ),
          homeTabs: home.homeTabs ?? ["wall", "ellene"],
          badgeCatalog,
          cart: cart.items.flatMap((item) =>
            Array.from({ length: item.quantity }, () => item.product.id),
          ),
          sectionCounts: (notifications.meta?.["sections"] ?? {}) as Record<string, number>,
          unreadNotifications: Number(notifications.meta?.["unread"] ?? auth.unreadNotifications),
          communityStats: home.stats,
        }));
        return;
      }
      const [
        home,
        members,
        posts,
        events,
        polls,
        notifications,
        gallery,
        sanctuaryCreations,
        premium,
        products,
        cart,
        purchases,
        newsletters,
        announcements,
        plans,
        badgeCatalog,
      ] = await Promise.all([
        api.get<HomePayload>("/home"),
        api.getPage<Member>("/members?per_page=50"),
        api.getPage<Post>("/posts?per_page=50"),
        api.getPage<EventItem>("/events?per_page=50"),
        api.get<Poll[]>("/polls"),
        api.getPage<NotificationItem>("/notifications?per_page=50"),
        api.getPage<GalleryItem>("/gallery?per_page=50"),
        auth.member.role === "premium" ||
        auth.member.role === "admin" ||
        auth.member.role === "ellene"
          ? api.getPage<GalleryItem>("/gallery?section=sanctuary&per_page=50")
          : Promise.resolve({ data: [] as GalleryItem[] }),
        auth.member.role === "premium" ||
        auth.member.role === "admin" ||
        auth.member.role === "ellene"
          ? api.get<PremiumItem[]>("/premium-items")
          : Promise.resolve([] as PremiumItem[]),
        api.get<Product[]>("/products?per_page=50"),
        api.get<{ items: { product: Product; quantity: number }[] }>("/cart"),
        api.getPage<Purchase>("/purchases?per_page=50"),
        api.getPage<Newsletter>("/newsletters"),
        api.get<Announcement[]>("/announcements"),
        api.get<{ code: string; amount: string }[]>("/plans"),
        api.get<BadgeCatalogItem[]>("/badges"),
      ]);
      const eventRows = [...events.data];
      for (let page = 2; page <= Number(events.meta?.["totalPages"] ?? 1); page++) {
        const next = await api.getPage<EventItem>(`/events?per_page=50&page=${page}`);
        eventRows.push(...next.data);
      }
      const pollRows = polls;
      const productsWithNumbers = products.map((product) => ({
        ...product,
        price: Number(product.price),
      }));
      const purchaseRows = purchases.data.map((purchase) => ({
        ...purchase,
        amount: Number(purchase.amount),
        date: (purchase as Purchase & { occurredOn?: string }).occurredOn ?? purchase.date,
      }));
      const premiumItems = premium.length
        ? premium
        : home.premium.map((item) => ({
            id: item.id,
            title: item.title,
            kind: "collection" as const,
            image: (item as PremiumItem & { cover?: string }).cover ?? item.image,
            description: item.description ?? "",
          }));
      const newsletterRows = await Promise.all(
        newsletters.data.map((newsletter) =>
          api.get<Newsletter>(`/newsletters/${encodeURIComponent(newsletter.id)}`),
        ),
      );
      const latestVersions = new Map(eventVersions.current);
      setFailure(null);
      setState((current) => ({
        ...current,
        accountId: auth.member.id,
        posts: [
          ...home.posts,
          ...posts.data.filter((post) => !home.posts.some((item) => item.id === post.id)),
        ],
        announcements,
        events: eventRows.map((event) => {
          if (
            current.accountId === auth.member.id &&
            versions.get(event.id) !== latestVersions.get(event.id)
          ) {
            const saved = current.events.find((item) => item.id === event.id);
            if (saved) return { ...event, rsvp: saved.rsvp ?? null, attendees: saved.attendees };
          }
          return event;
        }),
        polls: pollRows,
        votes: Object.fromEntries(
          pollRows.flatMap((poll) => (poll.myVote ? [[poll.id, poll.myVote]] : [])),
        ),
        gallery: gallery.data,
        sanctuaryCreations: sanctuaryCreations.data,
        premium: premiumItems,
        homeTabs: [
          ...new Set(
            (home.homeTabs ?? ["wall", "ellene"]).map((tab) =>
              tab === "sanctuary" ? "ellene" : tab,
            ),
          ),
        ],
        badgeCatalog,
        products: productsWithNumbers,
        cart: cart.items.flatMap((item) =>
          Array.from({ length: item.quantity }, () => item.product.id),
        ),
        purchases: purchaseRows,
        newsletters: newsletterRows,
        newsletterSubscribed: (newsletters.meta?.["subscribed"] as boolean | undefined)
          ? [auth.member.id]
          : [],
        newsletterSubscribers: Number(newsletters.meta?.["subscribers"] ?? 0),
        premiumPlans: {
          monthly: Number(
            plans.find((plan) => plan.code === "monthly")?.amount ??
              APP_CONFIG.premiumPlans.monthly,
          ),
          annual: Number(
            plans.find((plan) => plan.code === "annual")?.amount ?? APP_CONFIG.premiumPlans.annual,
          ),
          monthlyActive: plans.some((plan) => plan.code === "monthly"),
          annualActive: plans.some((plan) => plan.code === "annual"),
        },
        reacted: posts.data.filter((post) => post.reacted).map((post) => post.id),
        notifications: notifications.data,
        read: notifications.data.filter((item) => item.readAt).map((item) => item.id),
        sectionCounts: (notifications.meta?.["sections"] ?? {}) as Record<string, number>,
        unreadNotifications: Number(notifications.meta?.["unread"] ?? auth.unreadNotifications),
        communityStats: home.stats,
        membersData: members.data.map(withMemberAvatar),
      }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setFailure(null);
        setCsrfToken(null);
        setState((current) => ({ ...initial(), lang: current.lang }));
      } else {
        setFailure(serviceFailure(error) ?? 500);
        throw error;
      }
    } finally {
      setHydrated(true);
    }
  }, []);
  const refreshNotificationCounts = useCallback(async () => {
    const response = await api.getPage<NotificationItem>("/notifications?per_page=1");
    const unreadNotifications = Number(response.meta?.["unread"] ?? 0);
    const sectionCounts = (response.meta?.["sections"] ?? {}) as Record<string, number>;
    setState((current) => {
      const currentKeys = Object.keys(current.sectionCounts);
      const nextKeys = Object.keys(sectionCounts);
      const countsMatch =
        currentKeys.length === nextKeys.length &&
        nextKeys.every((key) => current.sectionCounts[key] === sectionCounts[key]);
      if (current.unreadNotifications === unreadNotifications && countsMatch) return current;
      return { ...current, unreadNotifications, sectionCounts };
    });
  }, []);

  useEffect(() => {
    if (isPublicRoute) {
      setHydrated(true);
      return;
    }
    void refresh().catch(() => undefined);
  }, [isPublicRoute, refresh]);

  useEffect(() => {
    const previousPathname = previousPathnameRef.current;
    previousPathnameRef.current = pathname;
    if (previousPathname === "/admin" && pathname !== "/admin" && !isPublicRoute) {
      setHydrated(false);
      void refresh().catch(() => undefined);
    }
  }, [isPublicRoute, pathname, refresh]);

  useEffect(() => {
    const refreshLanguageConfig = (event: Event) => {
      if (event.type === "storage") loadLanguageRegistry();
      else persistLanguageRegistry();
      const activeCodes = new Set(getLanguageCodes());
      // Force consumers of translated strings and the language toggle to refresh.
      setState((current) => ({
        ...current,
        lang: activeCodes.has(current.lang) ? current.lang : preferredLanguage(),
      }));
    };
    window.addEventListener("mh-language-config-changed", refreshLanguageConfig);
    window.addEventListener("storage", refreshLanguageConfig);
    return () => {
      window.removeEventListener("mh-language-config-changed", refreshLanguageConfig);
      window.removeEventListener("storage", refreshLanguageConfig);
    };
  }, []);

  useEffect(() => {
    if (hydrated) {
      try {
        localStorage.setItem(languageStorageKey, state.lang);
      } catch {
        /* Storage is optional. */
      }
      document.documentElement.lang = state.lang;
    }
  }, [state.lang, hydrated]);

  const update = useCallback((fn: (s: State) => State) => setState(fn), []);
  const login = useCallback(
    async (email: string, password: string) => {
      const auth = await api.post<AuthPayload>("/auth/login", { email, password });
      setCsrfToken(auth.csrfToken);
      await refresh();
    },
    [refresh],
  );
  const register = useCallback(
    async (input: {
      code: string;
      name: string;
      email: string;
      country: string;
      password: string;
    }) => {
      const auth = await api.post<AuthPayload>("/auth/register", input);
      setCsrfToken(auth.csrfToken);
      await refresh();
    },
    [refresh],
  );
  const verifyInvitation = useCallback(
    (code: string) =>
      api.post<{
        valid: boolean;
        remainingUses: number | null;
        recipientEmail: string | null;
      }>("/auth/invitation/verify", { code }),
    [],
  );
  const logout = useCallback(async () => {
    await api.post<void>("/auth/logout");
    setCsrfToken(null);
    setState((current) => ({ ...initial(), lang: current.lang }));
  }, []);

  const value = useMemo<StoreContextValue>(() => {
    const members = state.membersData;
    const me = state.accountId ? (getMember(state.accountId) ?? null) : null;
    const role: Role = me?.role ?? "visitor";
    return {
      state,
      hydrated,
      applyRsvp,
      update,
      refresh,
      refreshNotificationCounts,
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
    login,
    logout,
    register,
    verifyInvitation,
    getMember,
    t,
  ]);

  storeSource.snapshot = value;
  useEffect(() => storeSource.emit(), [storeSource, value]);

  if (failure && !isPublicRoute) return <ErrorScreen code={failure} language={state.lang} />;
  return <StoreContext.Provider value={storeSource}>{children}</StoreContext.Provider>;
}
