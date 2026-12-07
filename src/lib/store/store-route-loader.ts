import type { Role } from "@/config/app";
import type { NotificationItem } from "@/data/types";
import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import { loadBazaarData, loadCartData } from "./bazaar/bazaar-api";
import { loadCalendarData } from "./public/calendar-api";
import { loadGalleryData, loadMemberData, loadWallData } from "./public/community-api";
import { loadNotificationData, loadPollData } from "./public/engagement-api";
import { loadHomeData } from "./public/home-api";
import { loadMembershipData } from "./public/membership-api";
import { loadNewsletterIndex } from "./public/newsletter-api";
import { loadSecretChamberData } from "./public/secret-chamber-api";
import { fetchMembers } from "./public/public-api-utils";
import type { RoutePayload } from "./store-types";

async function loadNavigationCounts(): Promise<Partial<State>> {
  const page = await api.getPage<NotificationItem>("/notifications?per_page=1");
  return {
    unreadNotifications: Number(page.meta?.["unread"] ?? 0),
    sectionCounts: (page.meta?.["sections"] ?? {}) as Record<string, number>,
  };
}

async function loadRouteData(
  pathname: string,
  role: Role,
  accountId: string,
): Promise<RoutePayload> {
  if (pathname === "/") return loadHomeData(role);
  if (pathname === "/wall") return loadWallData();
  if (pathname === "/gallery") return loadGalleryData();
  if (pathname === "/events") return loadCalendarData();
  if (pathname === "/oracle") return loadPollData();
  if (pathname === "/notifications") return loadNotificationData();
  if (pathname === "/newsletters" || pathname === "/newsletters/")
    return loadNewsletterIndex(accountId);
  if (pathname.startsWith("/newsletters/")) return {};
  if (pathname === "/ellene" || pathname === "/sanctuary") return loadSecretChamberData(role);
  if (pathname === "/shop") return loadBazaarData();
  if (pathname === "/membership") return loadMembershipData(role);
  if (pathname === "/admin") return {};
  if (pathname === "/members" || pathname === "/members/")
    return { membersData: await fetchMembers() };
  if (pathname.startsWith("/members/")) return loadMemberData();
  return {};
}

export async function loadCurrentRouteData(pathname: string, role: Role, accountId: string) {
  const routeData = await loadRouteData(pathname, role, accountId);
  const [navigationData, cartData] = await Promise.all([
    "sectionCounts" in routeData ? Promise.resolve({}) : loadNavigationCounts(),
    "cart" in routeData ? Promise.resolve({}) : loadCartData(),
  ]);
  return { ...routeData, ...navigationData, ...cartData };
}
