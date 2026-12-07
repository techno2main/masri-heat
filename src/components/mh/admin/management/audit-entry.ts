export type AuditEntry = {
  action: string;
  targetType: string;
  targetId: number | null;
  actorId: string | null;
  createdAt: string;
};
