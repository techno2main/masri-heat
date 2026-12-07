import type { Dispatch, SetStateAction } from "react";
import type { BadgeCatalogItem, EventItem, Poll } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import type { AdminMember } from "@/components/mh/members/member-edit-dialog";
import type { EventDraft } from "@/components/mh/admin/events/event-create-form";
import type { PollDraft } from "@/components/mh/admin/polls/poll-create-form";
import type { OfficialDraft } from "@/components/mh/admin/publishing/official-publishing-form";
import MemberRow from "@/components/mh/admin/members/member-row";
import EventRow from "@/components/mh/admin/events/event-row";
import { EventCreateForm } from "@/components/mh/admin/events/event-create-form";
import PollRow from "@/components/mh/admin/polls/poll-row";
import { PollCreateForm } from "@/components/mh/admin/polls/poll-create-form";
import { OfficialPublishingForm } from "@/components/mh/admin/publishing/official-publishing-form";
import { HomeShortcutsPanel } from "@/components/mh/admin/navigation/home-shortcuts-panel";
import { LanguageManagerPanel } from "@/components/mh/localization/language-manager-panel";
import { BadgeManagerPanel } from "@/components/mh/admin/badges/badge-manager-panel";
import { AdminShopPanel } from "@/components/mh/admin/management/admin-shop-panel";
import { AdminPlansPanel } from "@/components/mh/admin/management/admin-plans-panel";
import { InvitationsPanel } from "@/components/mh/admin/management/invitations-panel";
import { AuditPanel } from "@/components/mh/admin/management/audit-panel";
import { AdminStatsPanel } from "@/components/mh/admin/management/admin-stats-panel";
import { ModerationPanel } from "@/components/mh/admin/management/moderation-panel";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";

export function AdminTabPanels(p: {
  activeTab: string;
  role: string;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  lang: string;
  members: AdminMember[];
  visibleMemberCount: number;
  setVisibleMemberCount: Dispatch<SetStateAction<number>>;
  memberId?: string | undefined;
  focusMemberId: string;
  onEditMember: (member: AdminMember) => void;
  onMemberStatus: (member: AdminMember, status: AdminMember["status"]) => Promise<void>;
  onMemberRemove: (member: AdminMember) => Promise<void>;
  refreshNotificationCounts: () => Promise<void>;
  focusId: string;
  focusKind: string;
  pendingOnly: boolean;
  events: EventItem[];
  onEditEvent: (event: EventItem) => void;
  onCreateEvent: (draft: EventDraft) => Promise<boolean>;
  onCancelEvent: (event: EventItem) => Promise<void>;
  polls: Poll[];
  onCreatePoll: (draft: PollDraft) => Promise<boolean>;
  onUpdatePoll: (poll: Poll) => void;
  onDeletePoll: (id: string) => void;
  orderId: string;
  onSaveOfficial: (draft: OfficialDraft) => Promise<boolean>;
  homeTabs: string[];
  onSaveHomeTabs: (tabs: string[]) => Promise<void>;
  onBadgeCatalogChanged: (catalog: BadgeCatalogItem[]) => void;
}) {
  return (
    <>
      {p.activeTab === "members" && (
        <TabsContent value="members">
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {p.members.slice(0, p.visibleMemberCount).map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                currentMemberId={p.memberId}
                focused={p.focusMemberId === member.id}
                onEdit={p.onEditMember}
                onStatusChange={(target) =>
                  void p.onMemberStatus(target, target.status === "active" ? "suspended" : "active")
                }
                onRemove={(target) => void p.onMemberRemove(target)}
              />
            ))}
          </ul>
          {p.visibleMemberCount < p.members.length && (
            <div className="mt-4 text-center">
              <Button
                variant="outline"
                onClick={() => p.setVisibleMemberCount((count) => count + 15)}
              >
                {p.t("common.loadMore")}
              </Button>
            </div>
          )}
        </TabsContent>
      )}
      {p.activeTab === "moderation" && (
        <TabsContent value="moderation">
          <ModerationPanel
            t={p.t}
            lang={p.lang}
            onChanged={() => void p.refreshNotificationCounts().catch(() => undefined)}
            focusId={p.focusId}
            focusKind={p.focusKind}
            pendingOnly={p.pendingOnly}
          />
        </TabsContent>
      )}
      {p.activeTab === "events" && (
        <TabsContent value="events">
          <EventCreateForm onSubmit={p.onCreateEvent} />
          <ul className="space-y-2">
            {p.events.map((event) => (
              <EventRow
                key={event.id}
                event={event}
                onEdit={p.onEditEvent}
                onCancel={(item) => void p.onCancelEvent(item)}
              />
            ))}
          </ul>
        </TabsContent>
      )}
      {p.activeTab === "polls" && (
        <TabsContent value="polls">
          <PollCreateForm onSubmit={p.onCreatePoll} />
          <ul className="space-y-2">
            {p.polls.map((poll) => (
              <PollRow
                key={poll.id}
                poll={poll}
                onUpdated={p.onUpdatePoll}
                onDeleted={p.onDeletePoll}
              />
            ))}
          </ul>
        </TabsContent>
      )}
      {p.activeTab === "invitations" && (
        <TabsContent value="invitations">
          <InvitationsPanel t={p.t} lang={p.lang} />
        </TabsContent>
      )}
      {p.activeTab === "audit" && (
        <TabsContent value="audit">
          <AuditPanel t={p.t} lang={p.lang} />
        </TabsContent>
      )}
      {p.activeTab === "stats" && (
        <TabsContent value="stats">
          <AdminStatsPanel t={p.t} lang={p.lang} />
        </TabsContent>
      )}
      {p.activeTab === "shop" && (
        <TabsContent value="shop">
          <AdminShopPanel
            t={p.t}
            lang={p.lang}
            focusOrderId={p.orderId}
            refreshNotificationCounts={p.refreshNotificationCounts}
          />
        </TabsContent>
      )}
      {p.activeTab === "plans" && (
        <TabsContent value="plans">
          <AdminPlansPanel t={p.t} lang={p.lang} />
        </TabsContent>
      )}
      {p.activeTab === "languages" && (
        <TabsContent value="languages">
          <LanguageManagerPanel />
        </TabsContent>
      )}
      {p.activeTab === "badges" && (
        <TabsContent value="badges">
          <BadgeManagerPanel onCatalogChanged={p.onBadgeCatalogChanged} />
        </TabsContent>
      )}
      {p.activeTab === "home" && (
        <TabsContent value="home">
          <HomeShortcutsPanel
            key={p.homeTabs.join("|")}
            initialTabs={p.homeTabs}
            onSave={p.onSaveHomeTabs}
          />
        </TabsContent>
      )}
      {p.role === "ellene" && p.activeTab === "official" && (
        <TabsContent value="official">
          <OfficialPublishingForm onSubmit={p.onSaveOfficial} />
        </TabsContent>
      )}
    </>
  );
}
