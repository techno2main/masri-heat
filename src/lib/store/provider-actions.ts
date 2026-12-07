import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { Role } from "@/config/app";
import type { EventItem, Member, Newsletter, NotificationItem } from "@/data/types";
import { withMemberAvatar } from "@/data/member-avatars";
import { api, ApiError, setCsrfToken } from "@/lib/api/client";
import type { PageError } from "@/lib/error-page";
import { serviceFailure } from "@/lib/service-failure";
import type { State } from "@/lib/store-context";
import { fetchNewsletterDetail } from "./public/newsletter-api";
import { loadCurrentRouteData } from "./store-route-loader";
import { useProviderAuthActions } from "./provider-auth-actions";
import type { AuthPayload } from "./provider-auth-actions";

type ProviderActionOptions = {
  pathname: MutableRefObject<string>;
  sessionChecked: MutableRefObject<boolean>;
  sessionMember: MutableRefObject<Member | null>;
  authVersion: MutableRefObject<number>;
  eventVersions: MutableRefObject<Map<string, number>>;
  setState: Dispatch<SetStateAction<State>>;
  setHydrated: Dispatch<SetStateAction<boolean>>;
  setFailure: Dispatch<SetStateAction<PageError | null>>;
  emptyState: (lang: State["lang"]) => State;
  newsletterDetails: Record<string, Newsletter>;
};

export function useProviderActions(options: ProviderActionOptions) {
  const {
    pathname,
    sessionChecked,
    sessionMember,
    authVersion,
    eventVersions,
    setState,
    setHydrated,
    setFailure,
    emptyState,
    newsletterDetails,
  } = options;

  const refresh = useCallback(async () => {
    if (["/login", "/join", "/reset-password"].includes(pathname.current)) {
      setHydrated(true);
      return;
    }
    const versionsBeforeLoad = new Map(eventVersions.current);
    const refreshVersion = authVersion.current;
    try {
      let member = sessionMember.current;
      if (!sessionChecked.current) {
        const auth = await api.get<AuthPayload>("/auth/me");
        if (refreshVersion === authVersion.current) {
          sessionChecked.current = true;
          member = auth.member ?? auth.user ?? null;
          sessionMember.current = member;
          setCsrfToken(auth.csrfToken);
        } else {
          return;
        }
      }
      if (!member) {
        setFailure(null);
        setState((current) => emptyState(current.lang));
        return;
      }
      const role = member.role as Role;
      const routeData = await loadCurrentRouteData(pathname.current, role, member.id);
      if (refreshVersion !== authVersion.current) return;
      const latestVersions = new Map(eventVersions.current);
      setFailure(null);
      setState((current) => {
        const members = routeData.membersData ?? current.membersData;
        const membersData = members.some((item) => item.id === member!.id)
          ? members
          : [...members, withMemberAvatar(member!)];
        const events = routeData.events?.map((event) => {
          if (
            current.accountId === member!.id &&
            versionsBeforeLoad.get(event.id) !== latestVersions.get(event.id)
          ) {
            const saved = current.events.find((item) => item.id === event.id);
            if (saved) return { ...event, rsvp: saved.rsvp ?? null, attendees: saved.attendees };
          }
          return event;
        });
        return {
          ...current,
          ...routeData,
          ...(events ? { events } : {}),
          accountId: member!.id,
          membersData,
        };
      });
    } catch (error) {
      if (refreshVersion !== authVersion.current) {
        return;
      }
      if (error instanceof ApiError && error.status === 401) {
        sessionMember.current = null;
        sessionChecked.current = true;
        setFailure(null);
        setCsrfToken(null);
        setState((current) => emptyState(current.lang));
      } else {
        setFailure(serviceFailure(error) ?? 500);
        throw error;
      }
    } finally {
      setHydrated(true);
    }
  }, [
    emptyState,
    authVersion,
    eventVersions,
    pathname,
    sessionChecked,
    sessionMember,
    setFailure,
    setHydrated,
    setState,
  ]);

  const refreshNotificationCounts = useCallback(async () => {
    const page = await api.getPage<NotificationItem>("/notifications?per_page=1");
    const unreadNotifications = Number(page.meta?.["unread"] ?? 0);
    const sectionCounts = (page.meta?.["sections"] ?? {}) as Record<string, number>;
    setState((current) => ({ ...current, unreadNotifications, sectionCounts }));
  }, [setState]);

  const loadNewsletter = useCallback(
    async (id: string): Promise<Newsletter> => {
      const cached = newsletterDetails[id];
      if (cached) return cached;
      const detail = await fetchNewsletterDetail(id);
      setState((current) => ({
        ...current,
        newsletterDetails: { ...current.newsletterDetails, [id]: detail },
      }));
      return detail;
    },
    [newsletterDetails, setState],
  );

  const { login, register, verifyInvitation, logout } = useProviderAuthActions({
    authVersion,
    sessionChecked,
    sessionMember,
    setState,
    emptyState,
  });

  return {
    refresh,
    refreshNotificationCounts,
    loadNewsletter,
    login,
    register,
    verifyInvitation,
    logout,
  };
}
