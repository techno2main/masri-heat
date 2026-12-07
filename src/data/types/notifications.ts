export type NotificationKind =
  "post" | "comment" | "reaction" | "event" | "announcement" | "premium" | "member_joined";

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  text: string;
  createdAt: string;
  link: string;
  subjectType?: string | null;
  subjectId?: string | null;
  readAt?: string | null;
};
