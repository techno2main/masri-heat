import { useState } from "react";
import { toast } from "sonner";
import type { TranslationKey } from "@/i18n/en";
import type { ModerationHistoryEntry } from "@/components/mh/admin/management/moderation-history-entry";
import { api, apiErrorText } from "@/lib/api/client";

export function useModerationHistory(t: (key: TranslationKey) => string) {
  const [history, setHistory] = useState<Record<string, ModerationHistoryEntry[]>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const toggle = async (entity: "posts" | "comments", id: string) => {
    const key = `${entity}:${id}`;
    if (open[key]) {
      setOpen((current) => ({ ...current, [key]: false }));
      return;
    }
    setOpen((current) => ({ ...current, [key]: true }));
    if (history[key]) return;
    setLoading((current) => ({ ...current, [key]: true }));
    try {
      const query = new URLSearchParams({
        type: entity === "posts" ? "post" : "comment",
        id,
        per_page: "50",
      });
      const result = await api.getPage<ModerationHistoryEntry>(
        `/admin/moderation/history?${query}`,
      );
      setHistory((current) => ({ ...current, [key]: result.data }));
    } catch (error) {
      toast.error(apiErrorText(t, error));
      setOpen((current) => ({ ...current, [key]: false }));
    } finally {
      setLoading((current) => ({ ...current, [key]: false }));
    }
  };
  const invalidate = (entity: "posts" | "comments", id: string) => {
    const key = `${entity}:${id}`;
    setHistory((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setOpen((current) => ({ ...current, [key]: false }));
  };
  return { history, open, loading, toggle, invalidate };
}
