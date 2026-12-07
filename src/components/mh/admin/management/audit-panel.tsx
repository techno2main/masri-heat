import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDateTime } from "@/lib/format";
import { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuditEntry } from "@/components/mh/admin/management/audit-entry";

export function AuditPanel({ t, lang }: { t: (key: TranslationKey) => string; lang: string }) {
  const perPage = 10;
  const emptyFilters = { actor: "", action: "", target_type: "", from: "", to: "" };
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(emptyFilters);
  const [draft, setDraft] = useState(emptyFilters);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const result = await api.getPage<AuditEntry>(`/admin/audit?${params.toString()}`);
      setEntries(result.data);
      setTotal(Number(result.meta?.["total"] ?? 0));
      setTotalPages(Number(result.meta?.["totalPages"] ?? 1));
    } catch (error) {
      setLoadFailed(true);
      toast.error(apiErrorText(t, error));
    } finally {
      setLoading(false);
    }
  }, [filters, page, t]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setFilters({
      actor: draft.actor.trim(),
      action: draft.action.trim(),
      target_type: draft.target_type.trim(),
      from: draft.from,
      to: draft.to,
    });
  };

  const clearFilters = () => {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <form
        className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={applyFilters}
      >
        <div>
          <Label htmlFor="audit-actor">{t("admin.auditActor")}</Label>
          <Input
            id="audit-actor"
            value={draft.actor}
            onChange={(event) => setDraft({ ...draft, actor: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="audit-action">{t("admin.auditAction")}</Label>
          <Input
            id="audit-action"
            value={draft.action}
            onChange={(event) => setDraft({ ...draft, action: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="audit-target">{t("admin.auditTargetType")}</Label>
          <Input
            id="audit-target"
            value={draft.target_type}
            onChange={(event) => setDraft({ ...draft, target_type: event.target.value })}
            placeholder={t("admin.auditTargetTypePlaceholder")}
          />
        </div>
        <div>
          <Label htmlFor="audit-from">{t("admin.auditFromUtc")}</Label>
          <Input
            id="audit-from"
            type="date"
            value={draft.from}
            onChange={(event) => setDraft({ ...draft, from: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="audit-to">{t("admin.auditToUtc")}</Label>
          <Input
            id="audit-to"
            type="date"
            value={draft.to}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })}
          />
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit">{t("admin.applyFilters")}</Button>
          <Button type="button" variant="outline" onClick={clearFilters}>
            {t("admin.clearFilters")}
          </Button>
        </div>
      </form>

      <p className="text-sm text-muted-foreground">
        {t("admin.auditEntries")}: {total}
      </p>
      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("admin.loading")}</p>
      ) : loadFailed ? (
        <p className="rounded-xl border border-destructive/40 p-8 text-center text-sm text-destructive">
          {t("error.server")}
        </p>
      ) : entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {t("admin.auditEmpty")}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {entries.map((entry, index) => (
            <li
              key={`${entry.createdAt}-${entry.action}-${entry.targetId}-${index}`}
              className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center"
            >
              <span className="font-medium">{entry.action}</span>
              <span className="text-sm text-muted-foreground">
                {t("admin.auditActor")}: {entry.actorId ?? "—"}
              </span>
              <span className="text-sm text-muted-foreground">
                {t("admin.auditTarget")}: {entry.targetType}{" "}
                {entry.targetId === null ? "" : `#${entry.targetId}`}
              </span>
              <time className="text-xs text-muted-foreground">
                {fmtDateTime(entry.createdAt, lang)}
              </time>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page <= 1}
          onClick={() => setPage((current) => current - 1)}
        >
          {t("common.previous")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("common.page")} {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page >= totalPages}
          onClick={() => setPage((current) => current + 1)}
        >
          {t("common.next")}
        </Button>
      </div>
    </div>
  );
}
