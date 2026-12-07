import { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { BadgeCatalogItem } from "@/data/types";
import { api, apiErrorText } from "@/lib/api/client";
import { useStore } from "@/lib/store-context";
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

type Draft = BadgeCatalogItem & { originalCode: string };
type NewBadge = Pick<BadgeCatalogItem, "code" | "labelEn" | "labelFr" | "labelEs">;

const emptyBadge = (): NewBadge => ({ code: "", labelEn: "", labelFr: "", labelEs: "" });

export function BadgeManagerPanel({
  onCatalogChanged,
}: {
  onCatalogChanged: (catalog: BadgeCatalogItem[]) => void;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  const confirm = useConfirmAction();
  const [rows, setRows] = useState<Draft[]>([]);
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

  const save = async (row: Draft) => {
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

  const remove = async (row: Draft) => {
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

  const input = (
    row: Draft,
    field: "code" | "labelEn" | "labelFr" | "labelEs",
    placeholder: string,
  ) => (
    <Input
      value={row[field]}
      aria-label={placeholder}
      placeholder={placeholder}
      onChange={(event) => edit(row.originalCode, field, event.target.value)}
    />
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
            <div
              key={row.originalCode}
              className="grid min-w-0 gap-3 rounded-lg border border-border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(100px,1fr)_repeat(3,minmax(120px,1.2fr))_minmax(58px,0.5fr)_minmax(340px,3fr)] lg:items-center"
            >
              {input(row, "code", `${t("admin.badgeCode")} (${t("admin.badgeCodeHelp")})`)}
              {input(row, "labelEn", t("admin.badgeEnglish"))}
              {input(row, "labelFr", t("admin.badgeFrench"))}
              {input(row, "labelEs", t("admin.badgeSpanish"))}
              <Input
                type="number"
                min="0"
                max="65535"
                value={row.sortOrder}
                aria-label={t("admin.badgeOrder")}
                onChange={(event) =>
                  edit(row.originalCode, "sortOrder", Number(event.target.value))
                }
              />
              <div className="flex min-w-0 items-center justify-between gap-2 whitespace-nowrap sm:col-span-2 lg:col-span-1">
                <label className="flex shrink-0 items-center gap-2 text-sm">
                  <Checkbox
                    checked={row.active}
                    onCheckedChange={(checked) =>
                      edit(row.originalCode, "active", checked === true)
                    }
                  />
                  {row.active ? t("admin.badgeActive") : t("admin.badgeInactive")}
                </label>
                <span className="min-w-0 truncate text-right text-xs text-muted-foreground">
                  {t("admin.badgeAssigned", { count: row.assignedCount })}
                </span>
                <div className="flex shrink-0 gap-2">
                  <Button
                    type="button"
                    size="icon"
                    className="size-8"
                    title={t("common.save")}
                    aria-label={t("common.save")}
                    disabled={saving !== null}
                    onClick={() => void save(row)}
                  >
                    <Save />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    className="size-8"
                    variant="outline"
                    disabled={saving !== null || row.assignedCount > 0}
                    title={row.assignedCount > 0 ? t("admin.badgeDeleteInUse") : t("common.delete")}
                    aria-label={t("common.delete")}
                    onClick={() => void remove(row)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
