export type ModerationHistoryEntry = {
  action: "hide" | "restore" | "remove";
  actorName: string | null;
  reason: string;
  previousStatus: string | null;
  status: string | null;
  createdAt: string;
};
