import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { AdminMember } from "@/components/mh/members/member-edit-dialog";
import type { AdminStore } from "@/lib/store/admin/admin-store";
import { withMemberAvatar } from "@/data/member-avatars";
import { api, apiErrorText } from "@/lib/api/client";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";

export function useAdminMembers({
  activeTab,
  isAdmin,
  t,
  update,
}: {
  activeTab: string;
  isAdmin: boolean;
  t: AdminStore["t"];
  update: AdminStore["update"];
}) {
  const confirm = useConfirmAction();
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [visibleMemberCount, setVisibleMemberCount] = useState(15);
  const [badgeCatalog, setBadgeCatalog] = useState<string[]>([]);
  const loadAdmin = useCallback(async () => {
    const badgesRequest = api
      .get<string[]>("/admin/badges")
      .then(setBadgeCatalog)
      .catch((error: unknown) => toast.error(apiErrorText(t, error)));
    const memberList = await api.getPage<AdminMember>("/admin/members?per_page=100");
    setMembers(memberList.data.map(withMemberAvatar));
    await badgesRequest;
  }, [t]);
  useEffect(() => {
    if (isAdmin && activeTab === "members") void loadAdmin();
  }, [activeTab, isAdmin, loadAdmin]);
  const onMemberUpdated = useCallback(
    (member: AdminMember) => {
      setMembers((current) => current.map((item) => (item.id === member.id ? member : item)));
      update((current) => ({
        ...current,
        membersData: current.membersData.map((item) => (item.id === member.id ? member : item)),
      }));
    },
    [update],
  );
  const updateMemberStatus = useCallback(
    async (member: AdminMember, status: AdminMember["status"]) => {
      if (!(await confirm())) return;
      try {
        onMemberUpdated(await api.patch<AdminMember>(`/admin/members/${member.id}`, { status }));
        toast.success(t("admin.saved"));
      } catch (error) {
        toast.error(apiErrorText(t, error));
      }
    },
    [confirm, onMemberUpdated, t],
  );
  const removeMember = useCallback(
    async (member: AdminMember) => {
      if (!(await confirm({ destructive: true }))) return;
      try {
        onMemberUpdated(
          await api.patch<AdminMember>(`/admin/members/${member.id}`, { status: "removed" }),
        );
        toast.success(t("admin.saved"));
      } catch (error) {
        toast.error(apiErrorText(t, error));
      }
    },
    [confirm, onMemberUpdated, t],
  );
  return {
    members,
    setMembers,
    visibleMemberCount,
    setVisibleMemberCount,
    badgeCatalog,
    setBadgeCatalog,
    onMemberUpdated,
    updateMemberStatus,
    removeMember,
  };
}
