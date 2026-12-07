import { needsEventResponse } from "@/lib/events";
import type {
  StoreContextValue,
  StoreDomain,
  StoreDomains,
  StoreSource,
} from "@/lib/store-context";
import { shallowEqual } from "@/lib/store-context";
import type { AdminStore } from "./admin/admin-store";
import type { BazaarStore } from "./bazaar/bazaar-store";
import type { NavigationStore } from "./navigation/navigation-store";
import type { PublicDataStore, PublicState } from "./public/public-data-store";

const domainKeys: StoreDomain[] = ["navigation", "public", "bazaar", "admin"];

export function createStoreDomains(value: StoreContextValue): StoreDomains {
  const { state } = value;
  const role = value.role;
  const navigation: NavigationStore = {
    hydrated: value.hydrated,
    lang: state.lang,
    me: value.me,
    role,
    isPremium: value.isPremium,
    isAdmin: value.isAdmin,
    unread: state.unreadNotifications,
    sectionCounts: state.sectionCounts,
    eventPendingCount: state.events.filter((event) => needsEventResponse(event, value.isPremium))
      .length,
    pollPendingCount: state.polls.filter(
      (poll) => !poll.closed && !poll.myVote && Date.parse(poll.closesAt) > Date.now(),
    ).length,
    cartCount: state.cart.length,
    t: value.t,
    refreshNotificationCounts: value.refreshNotificationCounts,
    logout: value.logout,
  };
  const publicState: PublicState = {
    accountId: state.accountId,
    posts: state.posts,
    reacted: state.reacted,
    votes: state.votes,
    polls: state.polls,
    events: state.events,
    announcements: state.announcements,
    read: state.read,
    membersData: state.membersData,
    newsletterSubscribed: state.newsletterSubscribed,
    gallery: state.gallery,
    sanctuaryCreations: state.sanctuaryCreations,
    premium: state.premium,
    newsletters: state.newsletters,
    newsletterDetails: state.newsletterDetails,
    notifications: state.notifications,
    communityStats: state.communityStats,
    newsletterSubscribers: state.newsletterSubscribers,
    premiumPlans: state.premiumPlans,
    homeTabs: state.homeTabs,
    badgeCatalog: state.badgeCatalog,
  };
  const publicData: PublicDataStore = {
    t: value.t,
    members: value.members,
    getMember: value.getMember,
    me: value.me,
    role,
    isPremium: value.isPremium,
    applyRsvp: value.applyRsvp,
    update: value.update,
    refresh: value.refresh,
    refreshNotificationCounts: value.refreshNotificationCounts,
    lang: state.lang,
    state: publicState,
  };
  const bazaar: BazaarStore = {
    t: value.t,
    me: value.me,
    update: value.update,
    refresh: value.refresh,
    lang: state.lang,
    state: { products: state.products, cart: state.cart, purchases: state.purchases },
  };
  const admin: AdminStore = {
    t: value.t,
    role,
    isAdmin: value.isAdmin,
    me: value.me,
    update: value.update,
    refreshNotificationCounts: value.refreshNotificationCounts,
    getMember: value.getMember,
    lang: state.lang,
    members: value.members,
    events: state.events,
    polls: state.polls,
    homeTabs: state.homeTabs,
    badgeCatalog: state.badgeCatalog,
  };
  return { navigation, public: publicData, bazaar, admin };
}

export function createStoreSource(): StoreSource {
  const listeners = new Set<() => void>();
  const domainListeners: Record<StoreDomain, Set<() => void>> = {
    navigation: new Set(),
    public: new Set(),
    bazaar: new Set(),
    admin: new Set(),
  };
  const dirtyDomains = new Set<StoreDomain>();
  const source: StoreSource = {
    snapshot: null as unknown as StoreContextValue,
    domains: { navigation: {}, public: {}, bazaar: {}, admin: {} },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    subscribeDomain: (domain, listener) => {
      domainListeners[domain].add(listener);
      return () => domainListeners[domain].delete(listener);
    },
    publish: (snapshot, domains) => {
      source.snapshot = snapshot;
      for (const domain of domainKeys) {
        if (!shallowEqual(source.domains[domain], domains[domain])) {
          source.domains[domain] = domains[domain];
          dirtyDomains.add(domain);
        }
      }
    },
    emit: () => {
      for (const listener of listeners) listener();
      for (const domain of dirtyDomains) {
        for (const listener of domainListeners[domain]) listener();
      }
      dirtyDomains.clear();
    },
  };
  return source;
}
