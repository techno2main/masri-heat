import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { BadgeCatalogItem } from "@/data/types";
import { api, apiErrorText } from "@/lib/api/client";
import { useStore } from "@/lib/store-context";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { Button } from "@/components/ui/button";
import { BadgeRow } from "@/components/mh/admin/badges/badge-row";
import { Input } from "@/components/ui/input";

export type BadgeDraft = BadgeCatalogItem & { originalCode: string };
type NewBadge = Pick<BadgeCatalogItem, "code" | "labelEn" | "labelFr" | "labelEs">;

const emptyBadge = (): NewBadge => ({ code: "", labelEn: "", labelFr: "", labelEs: "" });

export function BadgeManagerPanel({
  onCatalogChanged,
}: {
  onCatalogChanged: (catalog: BadgeCatalogItem[]) => void;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  const confirm = useConfirmAction();
  const [rows, setRows] = useState<BadgeDraft[]>([]);
  const [create, setCreate] = useState<NewBadge>(emptyBadge);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async (): Promise<BadgeCatalogItem[] | null> => {
    setLoading(true);
    try {
      const catalog = await api.get<BadgeCatalogItem[]>("/admin/badge-catalog");
      setRows(catalog.map((item) => ({ ...item, originalCode: item.code })));
      return catalog;
    } catch (error) {
      toast.error(apiErrorText(t, error));
      return null;
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (row: BadgeDraft) => {
    setSaving(row.originalCode);
    try {
      await api.patch<BadgeCatalogItem>(
        `/admin/badge-catalog/${encodeURIComponent(row.originalCode)}`,
        {
          code: row.code,
          labelEn: row.labelEn,
          labelFr: row.labelFr,
          labelEs: row.labelEs,
          sortOrder: row.sortOrder,
          active: row.active,
        },
      );
      const catalog = await load();
      if (catalog) onCatalogChanged(catalog);
      toast.success(t("admin.badgeSaved"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSaving(null);
    }
  };

  const add = async () => {
    setSaving("new");
    try {
      await api.post<BadgeCatalogItem>("/admin/badge-catalog", {
        ...create,
        sortOrder: Math.max(0, ...rows.map((row) => row.sortOrder)) + 1,
        active: true,
      });
      const catalog = await load();
      if (catalog) onCatalogChanged(catalog);
      setCreate(emptyBadge());
      toast.success(t("admin.badgeSaved"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSaving(null);
    }
  };

  const remove = async (row: BadgeDraft) => {
    if (row.assignedCount > 0) return;
    if (
      !(await confirm({
        description: t("admin.badgeDeleteConfirm", { name: row.labelEn }),
        destructive: true,
      }))
    )
      return;
    setSaving(row.originalCode);
    try {
      await api.delete(`/admin/badge-catalog/${encodeURIComponent(row.originalCode)}`);
      const catalog = await load();
      if (catalog) onCatalogChanged(catalog);
      toast.success(t("admin.badgeDeleted"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSaving(null);
    }
  };

  const edit = (
    originalCode: string,
    field: keyof BadgeCatalogItem,
    value: string | number | boolean,
  ) =>
    setRows((current) =>
      current.map((item) =>
        item.originalCode === originalCode ? { ...item, [field]: value } : item,
      ),
    );

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4">
      <header>
        <h2 className="font-display text-xl font-semibold text-gold">{t("admin.badgeManager")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("admin.badgeManagerHelp")}</p>
      </header>

      <div className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(110px,1fr)_repeat(3,minmax(135px,1.2fr))_auto]">
        <Input
          value={create.code}
          placeholder={`${t("admin.badgeCode")} (${t("admin.badgeCodeHelp")})`}
          aria-label={t("admin.badgeCode")}
          onChange={(event) => setCreate((item) => ({ ...item, code: event.target.value }))}
        />
        <Input
          value={create.labelEn}
          placeholder={t("admin.badgeEnglish")}
          aria-label={t("admin.badgeEnglish")}
          onChange={(event) => setCreate((item) => ({ ...item, labelEn: event.target.value }))}
        />
        <Input
          value={create.labelFr}
          placeholder={t("admin.badgeFrench")}
          aria-label={t("admin.badgeFrench")}
          onChange={(event) => setCreate((item) => ({ ...item, labelFr: event.target.value }))}
        />
        <Input
          value={create.labelEs}
          placeholder={t("admin.badgeSpanish")}
          aria-label={t("admin.badgeSpanish")}
          onChange={(event) => setCreate((item) => ({ ...item, labelEs: event.target.value }))}
        />
        <Button
          type="button"
          className="shrink-0"
          disabled={saving !== null || Object.values(create).some((value) => !value.trim())}
          onClick={() => void add()}
        >
          <Plus /> {t("admin.badgeAdd")}
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : (
        <div className="space-y-3">
          <div className="hidden items-center gap-2 px-3 text-xs font-semibold text-primary lg:grid lg:grid-cols-[minmax(100px,1fr)_repeat(3,minmax(120px,1.2fr))_minmax(58px,0.5fr)_minmax(340px,3fr)]">
            <span>{t("admin.badgeCode")}</span>
            <span>{t("admin.badgeEnglish")}</span>
            <span>{t("admin.badgeFrench")}</span>
            <span>{t("admin.badgeSpanish")}</span>
            <span>{t("admin.badgeOrder")}</span>
            <span>{t("admin.badgeStatusActions")}</span>
          </div>
          {rows.map((row) => (
            <BadgeRow
              key={row.originalCode}
              row={row}
              saving={saving !== null}
              onEdit={edit}
              onSave={save}
              onRemove={remove}
            />
          ))}
        </div>
      )}
    </section>
  );
}
