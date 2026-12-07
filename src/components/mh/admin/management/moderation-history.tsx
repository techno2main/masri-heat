import type { TranslationKey } from "@/i18n/en";
import type { ModerationHistoryEntry } from "@/components/mh/admin/management/moderation-history-entry";
import { fmtDateTime } from "@/lib/format";

export function ModerationHistory({
  entries,
  isOpen,
  loading,
  lang,
  t,
  statusLabel,
}: {
  entries: ModerationHistoryEntry[];
  isOpen: boolean;
  loading: boolean;
  lang: string;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  statusLabel: (status: string) => string;
}) {
  if (!isOpen) return null;
  if (loading)
    return <p className="text-sm text-muted-foreground">{t("admin.moderationHistoryLoading")}</p>;
  if (entries.length === 0)
    return <p className="text-sm text-muted-foreground">{t("admin.moderationHistoryEmpty")}</p>;
  const actionKey: Record<ModerationHistoryEntry["action"], TranslationKey> = {
    hide: "admin.moderationHide",
    restore: "admin.moderationRestore",
    remove: "admin.remove",
  };
  return (
    <ol className="space-y-2 rounded-lg bg-muted/40 p-3 text-xs">
      {entries.map((entry, index) => (
        <li
          key={`${entry.createdAt}-${index}`}
          className="border-b border-border pb-2 last:border-0 last:pb-0"
        >
          <div className="flex flex-wrap justify-between gap-2 font-medium">
            <span>
              {t(actionKey[entry.action])} · {statusLabel(entry.previousStatus ?? "")}
              {entry.status ? ` → ${statusLabel(entry.status)}` : ""}
            </span>
            <span>{fmtDateTime(entry.createdAt, lang as "en" | "fr")}</span>
          </div>
          <p>{t("admin.moderationActor", { name: entry.actorName ?? "—" })}</p>
          <p className="text-muted-foreground">
            {entry.reason || t("admin.moderationReasonEmpty")}
          </p>
        </li>
      ))}
    </ol>
  );
}
