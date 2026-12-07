import type { BadgeCatalogItem, EventItem } from "@/data/types";
import type { AdminMember } from "@/components/mh/members/member-edit-dialog";
import { EventEditDialog } from "@/components/mh/events/event-edit-dialog";
import { MemberEditDialog } from "@/components/mh/members/member-edit-dialog";

export function AdminEditDialogs({
  event,
  setEvent,
  member,
  setMember,
  badgeCatalog,
  role,
  currentMemberId,
  onMemberUpdated,
  updateEvent,
}: {
  event: EventItem | null;
  setEvent: (event: EventItem | null) => void;
  member: AdminMember | null;
  setMember: (member: AdminMember | null) => void;
  badgeCatalog: string[];
  role: string;
  currentMemberId?: string | undefined;
  onMemberUpdated: (member: AdminMember) => void;
  updateEvent: (event: EventItem) => void;
}) {
  return (
    <>
      {event && (
        <EventEditDialog
          event={event}
          readOnly={
            Date.parse(event.date) <= Date.now() ||
            event.status === "completed" ||
            event.status === "cancelled"
          }
          onClose={() => setEvent(null)}
          onSaved={updateEvent}
        />
      )}
      {member && (role === "admin" || role === "ellene") && (
        <MemberEditDialog
          key={`admin-${member.id}`}
          member={member}
          badgeCatalog={badgeCatalog}
          actorRole={role}
          staffSelf={member.id === currentMemberId}
          mode="admin"
          open
          onOpenChange={(open) => {
            if (!open) setMember(null);
          }}
          onSaved={(updated) => {
            setMember(updated);
            onMemberUpdated(updated);
          }}
        />
      )}
    </>
  );
}
