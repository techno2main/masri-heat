import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { Member } from "@/data/types";
import { withMemberAvatar } from "@/data/member-avatars";
import { api, setCsrfToken } from "@/lib/api/client";
import type { State } from "@/lib/store-context";

export type AuthPayload = {
  authenticated?: boolean;
  member?: Member | null;
  user?: Member | null;
  csrfToken: string | null;
  unreadNotifications: number;
};

type Options = {
  authVersion: MutableRefObject<number>;
  sessionChecked: MutableRefObject<boolean>;
  sessionMember: MutableRefObject<Member | null>;
  setState: Dispatch<SetStateAction<State>>;
  emptyState: (lang: State["lang"]) => State;
};

export function useProviderAuthActions(options: Options) {
  const { authVersion, sessionChecked, sessionMember, setState, emptyState } = options;

  const commitAuth = useCallback(
    (auth: AuthPayload) => {
      const member = auth.member ?? auth.user ?? null;
      sessionChecked.current = true;
      sessionMember.current = member;
      setCsrfToken(auth.csrfToken);
      setState((current) => {
        if (!member) return emptyState(current.lang);
        const hydratedMember = withMemberAvatar(member);
        const membersData = current.membersData.some((item) => item.id === member.id)
          ? current.membersData.map((item) => (item.id === member.id ? hydratedMember : item))
          : [...current.membersData, hydratedMember];
        return { ...current, accountId: member.id, membersData };
      });
    },
    [emptyState, sessionChecked, sessionMember, setState],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      authVersion.current += 1;
      const auth = await api.post<AuthPayload>("/auth/login", { email, password });
      commitAuth(auth);
    },
    [authVersion, commitAuth],
  );
  const register = useCallback(
    async (input: {
      code: string;
      name: string;
      email: string;
      country: string;
      password: string;
    }) => {
      authVersion.current += 1;
      const auth = await api.post<AuthPayload>("/auth/register", input);
      commitAuth(auth);
    },
    [authVersion, commitAuth],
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
    authVersion.current += 1;
    sessionChecked.current = true;
    sessionMember.current = null;
    setCsrfToken(null);
    setState((current) => emptyState(current.lang));
  }, [authVersion, emptyState, sessionChecked, sessionMember, setState]);

  return { login, register, verifyInvitation, logout };
}
