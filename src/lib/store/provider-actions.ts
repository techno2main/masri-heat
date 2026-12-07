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

type AuthPayload = {
  authenticated?: boolean;
  member?: Member | null;
  user?: Member | null;
  csrfToken: string | null;
  unreadNotifications: number;
};

type ProviderActionOptions = {
  pathname: MutableRefObject<string>;
  sessionChecked: MutableRefObject<boolean>;
  sessionMember: MutableRefObject<Member | null>;
  eventVersions: MutableRefObject<Map<string, number>>;
  setState: Dispatch<SetStateAction<State>>;
  setHydrated: Dispatch<SetStateAction<boolean>>;
  setFailure: Dispatch<SetStateAction<PageError | null>>;
  emptyState: (lang: State["lang"]) => State;
  newsletterDetails: Record<string, Newsletter>;
};

function memberFromAuth(auth: AuthPayload): Member | null {
  return auth.member ?? auth.user ?? null;
}

export function useProviderActions(options: ProviderActionOptions) {
  const {
    pathname,
    sessionChecked,
    sessionMember,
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
    try {
      let member = sessionMember.current;
      if (!sessionChecked.current) {
        const auth = await api.get<AuthPayload>("/auth/me");
        sessionChecked.current = true;
        member = memberFromAuth(auth);
        sessionMember.current = member;
        setCsrfToken(auth.csrfToken);
      }
      if (!member) {
        setFailure(null);
        setState((current) => emptyState(current.lang));
        return;
      }
      const role = member.role as Role;
      const routeData = await loadCurrentRouteData(pathname.current, role, member.id);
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

  const login = useCallback(
    async (email: string, password: string) => {
      const auth = await api.post<AuthPayload>("/auth/login", { email, password });
      sessionChecked.current = true;
      sessionMember.current = memberFromAuth(auth);
      setCsrfToken(auth.csrfToken);
    },
    [sessionChecked, sessionMember],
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
      sessionChecked.current = true;
      sessionMember.current = memberFromAuth(auth);
      setCsrfToken(auth.csrfToken);
    },
    [sessionChecked, sessionMember],
  );
  const verifyInvitation = useCallback(
    (code: string) =>
      api.post<{ valid: boolean; remainingUses: number | null; recipientEmail: string | null }>(
        "/auth/invitation/verify",
        { code },
      ),
    [],
  );
  const logout = useCallback(async () => {
    await api.post<void>("/auth/logout");
    sessionChecked.current = true;
    sessionMember.current = null;
    setCsrfToken(null);
    setState((current) => emptyState(current.lang));
  }, [emptyState, sessionChecked, sessionMember, setState]);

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
