import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { APP_CONFIG, type Role } from "@/config/app";
import { en, type TranslationKey } from "@/i18n/en";
import { fr } from "@/i18n/fr";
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
import { api, ApiError, setCsrfToken } from "@/lib/api/client";
import { StoreContext, type State, type StoreContextValue } from "./store-context";

type AuthPayload = { member: Member; csrfToken: string; unreadNotifications: number };
type HomePayload = {
  stats: { members: number; postsThisWeek: number; countries: number };
  posts: Post[];
  announcements: Announcement[];
  events: EventItem[];
  gallery: GalleryItem[];
  premium: PremiumItem[];
};

const initial = (): State => ({
  lang: APP_CONFIG.defaultLanguage,
  accountId: null,
  posts: [],
  reacted: [],
  rsvp: {},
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
  premium: [],
  products: [],
  newsletters: [],
  notifications: [],
  communityStats: { members: 0, postsThisWeek: 0, countries: 0 },
  sectionCounts: {},
  unreadNotifications: 0,
  newsletterSubscribers: 0,
  premiumPlans: { ...APP_CONFIG.premiumPlans, monthlyActive: false, annualActive: false },
});

const dict = { en, fr };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);
  const { pathname } = useLocation();
  const isPublicRoute = pathname === "/login" || pathname === "/join";

  const refresh = useCallback(async () => {
    try {
      const auth = await api.get<AuthPayload>("/auth/me");
      setCsrfToken(auth.csrfToken);
      const [
        home,
        members,
        posts,
        events,
        polls,
        notifications,
        gallery,
        premium,
        products,
        cart,
        purchases,
        newsletters,
        announcements,
        plans,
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
          ? api.get<PremiumItem[]>("/premium-items")
          : Promise.resolve([] as PremiumItem[]),
        api.get<Product[]>("/products?per_page=50"),
        api.get<{ items: { product: Product; quantity: number }[] }>("/cart"),
        api.getPage<Purchase>("/purchases?per_page=50"),
        api.getPage<Newsletter>("/newsletters"),
        api.get<Announcement[]>("/announcements"),
        api.get<{ code: string; amount: string }[]>("/plans"),
      ]);
      const eventRows = [
        ...home.events,
        ...events.data.filter((event) => !home.events.some((item) => item.id === event.id)),
      ];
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
      setState((current) => ({
        ...current,
        accountId: auth.member.id,
        posts: [
          ...home.posts,
          ...posts.data.filter((post) => !home.posts.some((item) => item.id === post.id)),
        ],
        announcements,
        events: eventRows,
        polls: pollRows,
        rsvp: Object.fromEntries(
          eventRows.flatMap((event) => (event.rsvp ? [[event.id, event.rsvp]] : [])),
        ),
        votes: Object.fromEntries(
          pollRows.flatMap((poll) => (poll.myVote ? [[poll.id, poll.myVote]] : [])),
        ),
        gallery: gallery.data,
        premium: premiumItems,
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
        membersData: members.data,
      }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setCsrfToken(null);
        setState((current) => ({ ...initial(), lang: current.lang }));
      } else {
        console.error("Unable to refresh MASRI HEAT data", error);
        throw error;
      }
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    const savedLanguage = localStorage.getItem("masri-heat-language");
    if (savedLanguage === "en" || savedLanguage === "fr") {
      setState((current) => ({ ...current, lang: savedLanguage }));
    }
    if (isPublicRoute) {
      setHydrated(true);
      return;
    }
    void refresh().catch(() => undefined);
  }, [isPublicRoute, refresh]);

  useEffect(() => {
    if (hydrated) {
      localStorage.setItem("masri-heat-language", state.lang);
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
      api.post<{ valid: boolean; remainingUses: number | null }>("/auth/invitation/verify", {
        code,
      }),
    [],
  );
  const logout = useCallback(async () => {
    await api.post<void>("/auth/logout");
    setCsrfToken(null);
    setState((current) => ({ ...initial(), lang: current.lang }));
  }, []);

  const value = useMemo<StoreContextValue>(() => {
    const members = state.membersData;
    const getMember = (id: string) => members.find((member) => member.id === id);
    const me = state.accountId ? (getMember(state.accountId) ?? null) : null;
    const role: Role = me?.role ?? "visitor";
    const t = (key: TranslationKey, vars?: Record<string, string | number>) => {
      let text = dict[state.lang][key] ?? key;
      if (vars)
        for (const [name, replacement] of Object.entries(vars))
          text = text.replace(`{${name}}`, String(replacement));
      return text;
    };
    return {
      state,
      hydrated,
      update,
      refresh,
      login,
      logout,
      register,
      verifyInvitation,
      t,
      members,
      getMember,
      me,
      role,
      tx: (english: string, french: string) => (state.lang === "fr" ? french : english),
      isPremium: role === "premium" || role === "admin" || role === "ellene",
      isAdmin: role === "admin" || role === "ellene",
    };
  }, [state, hydrated, update, refresh, login, logout, register, verifyInvitation]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
