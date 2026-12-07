import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import type { AdminMember } from "@/components/mh/members/member-edit-dialog";
import type { EventItem } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { useAdminStore } from "@/lib/store/admin/admin-store";
import { PageHeader } from "@/components/mh/layout/ui";
import { Tabs } from "@/components/ui/tabs";
import { useAdminNavigation } from "@/components/mh/admin/hooks/use-admin-navigation";
import { useAdminMembers } from "@/components/mh/admin/hooks/use-admin-members";
import { useAdminContentActions } from "@/components/mh/admin/hooks/use-admin-content-actions";
import { useAdminTabData } from "@/components/mh/admin/hooks/use-admin-tab-data";
import { useAdminMemberCreation } from "@/components/mh/admin/hooks/use-admin-member-creation";
import { AdminTabNavigation } from "@/components/mh/admin/management/admin-tab-navigation";
import { AdminTabPanels } from "@/components/mh/admin/management/admin-tab-panels";
import { AdminMemberCreateDialog } from "@/components/mh/admin/management/admin-member-create-dialog";
import { AdminEditDialogs } from "@/components/mh/admin/management/admin-edit-dialogs";

export type AdminSearch = {
  tab: string;
  order: string;
  member: string;
  status: string;
  focus: string;
  kind: string;
  q: string;
};

export function AdminPage({ search }: { search: AdminSearch }) {
  const { t, isAdmin, role, lang, homeTabs, events, polls, update, refreshNotificationCounts, me } =
    useAdminStore((store) => ({
      t: store.t,
      isAdmin: store.isAdmin,
      role: store.role,
      lang: store.lang,
      homeTabs: store.homeTabs,
      events: store.events,
      polls: store.polls,
      update: store.update,
      refreshNotificationCounts: store.refreshNotificationCounts,
      me: store.me,
    }));
  const navigation = useAdminNavigation(role, t, search.tab);
  const { activeTab, activateTab } = navigation;
  const membersState = useAdminMembers({ activeTab, isAdmin, t, update });
  const {
    members,
    setMembers,
    visibleMemberCount,
    setVisibleMemberCount,
    badgeCatalog,
    setBadgeCatalog,
    onMemberUpdated,
    updateMemberStatus,
    removeMember,
  } = membersState;
  const createMemberState = useAdminMemberCreation(t, setMembers);
  const actions = useAdminContentActions(t, update, setBadgeCatalog);
  const {
    updateEvent,
    createEvent,
    cancelEvent,
    updatePoll,
    deletePoll,
    createPoll,
    saveOfficial,
    saveHomeTabs,
    updateBadgeCatalog,
  } = actions;
  const [editingMember, setEditingMember] = useState<AdminMember | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  useAdminTabData(activeTab, isAdmin, t, update);

  if (!isAdmin)
    return (
      <div className="py-20 text-center">
        <ShieldAlert className="mx-auto size-10 text-destructive" />
        <p className="mt-3 text-muted-foreground">{t("admin.denied")}</p>
      </div>
    );
  return (
    <div>
      <PageHeader
        title={t("admin.title")}
        subtitle={t("admin.subtitle")}
        onTitleClick={() => {
          activateTab(navigation.adminTabs[0][0]);
          navigation.updateNavPreview(0);
          navigation.setTabMenuOpen(false);
        }}
      />
      <Tabs
        value={activeTab}
        onValueChange={activateTab}
        onTouchStart={navigation.onTouchStart}
        onTouchEnd={navigation.onTouchEnd}
      >
        <AdminTabNavigation
          nav={navigation}
          activeTab={activeTab}
          t={t}
          onAddMember={() => {
            createMemberState.setStep("choose");
            createMemberState.setOpen(true);
          }}
        />
        <AdminTabPanels
          activeTab={activeTab}
          role={role}
          t={t}
          lang={lang}
          members={members}
          visibleMemberCount={visibleMemberCount}
          setVisibleMemberCount={setVisibleMemberCount}
          memberId={me?.id}
          focusMemberId={search.member}
          onEditMember={setEditingMember}
          onMemberStatus={updateMemberStatus}
          onMemberRemove={removeMember}
          refreshNotificationCounts={refreshNotificationCounts}
          focusId={search.focus}
          focusKind={search.kind}
          pendingOnly={search.status === "pending"}
          events={events}
          onEditEvent={setEditingEvent}
          onCreateEvent={createEvent}
          onCancelEvent={cancelEvent}
          polls={polls}
          onCreatePoll={createPoll}
          onUpdatePoll={updatePoll}
          onDeletePoll={deletePoll}
          orderId={search.order}
          onSaveOfficial={saveOfficial}
          homeTabs={homeTabs}
          onSaveHomeTabs={saveHomeTabs}
          onBadgeCatalogChanged={updateBadgeCatalog}
        />
      </Tabs>
      <AdminMemberCreateDialog
        open={createMemberState.open}
        setOpen={createMemberState.setOpen}
        step={createMemberState.step}
        setStep={createMemberState.setStep}
        member={createMemberState.member}
        setMember={createMemberState.setMember}
        setSetupLink={createMemberState.setSetupLink}
        setupLink={createMemberState.setupLink}
        creating={createMemberState.creating}
        t={t}
        onCreate={(event) => void createMemberState.createMember(event)}
        onInvite={() => {
          createMemberState.close();
          activateTab("invitations");
        }}
      />
      <AdminEditDialogs
        event={editingEvent}
        setEvent={setEditingEvent}
        member={editingMember}
        setMember={setEditingMember}
        badgeCatalog={badgeCatalog}
        role={role}
        currentMemberId={me?.id}
        onMemberUpdated={onMemberUpdated}
        updateEvent={updateEvent}
      />
    </div>
  );
}
