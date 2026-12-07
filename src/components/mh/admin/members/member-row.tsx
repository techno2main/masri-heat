import { memo } from "react";
import { Ban, CircleCheck, Pencil, Trash2 } from "lucide-react";
import type { TranslationKey } from "@/i18n/en";
import { useStore } from "@/lib/store-context";
import { Avatar, MemberName } from "@/components/mh/layout/ui";
import type { AdminMember } from "@/components/mh/members/member-edit-dialog";
import { Button } from "@/components/ui/button";

type Props = {
  member: AdminMember;
  currentMemberId: string | undefined;
  focused: boolean;
  onEdit: (member: AdminMember) => void;
  onStatusChange: (member: AdminMember) => void;
  onRemove: (member: AdminMember) => void;
};

function MemberRow({ member, currentMemberId, focused, onEdit, onStatusChange, onRemove }: Props) {
  const t = useStore((store) => store.t);
  const inactive = member.status !== "active";
  const isStaff = member.role === "admin" || member.role === "ellene";

  return (
    <li
      id={`admin-member-${member.id}`}
      className={`flex min-w-0 items-center gap-2 px-3 py-3 transition-colors sm:gap-4 sm:px-4 ${focused ? "rounded-lg bg-primary/10 ring-2 ring-primary" : ""}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar member={member} size="sm" />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">
            <MemberName member={member} />
          </div>
          <div className="text-xs text-muted-foreground">
            @{member.username}
            {inactive && (
              <span className="text-destructive">{` (${t(`admin.status.${member.status}` as TranslationKey)})`}</span>
            )}
            {` · ${t(`role.${member.role}`)}`}
          </div>
        </div>
      </div>
      {(isStaff ? member.id === currentMemberId : member.id !== currentMemberId) && (
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label={t("admin.access")}
            title={t("admin.access")}
            onClick={() => onEdit(member)}
          >
            <Pencil className="size-4" />
          </Button>
          {!isStaff && (
            <>
              <Button
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={inactive ? t("admin.activate") : t("admin.suspend")}
                title={inactive ? t("admin.activate") : t("admin.suspend")}
                onClick={() => onStatusChange(member)}
              >
                {inactive ? <CircleCheck className="size-4" /> : <Ban className="size-4" />}
              </Button>
              {member.status !== "removed" && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8 text-destructive"
                  aria-label={t("admin.remove")}
                  title={t("admin.remove")}
                  onClick={() => onRemove(member)}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

export default memo(MemberRow);
