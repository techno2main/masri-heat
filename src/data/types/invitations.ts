export type Invitation = {
  id: number;
  code: string;
  recipientEmail: string | null;
  maxUses: number | null;
  usesCount: number;
  remainingUses: number | null;
  expiresAt: string | null;
  sentAt: string | null;
  lastRemindedAt: string | null;
  reminderCount: number;
  activatedMembers: { id: string; displayName: string; activatedAt: string }[];
  revokedAt: string | null;
  createdAt: string;
};
