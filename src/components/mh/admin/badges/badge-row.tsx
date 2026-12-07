import { Save, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import type { BadgeCatalogItem } from "@/data/types";
import type { BadgeDraft } from "./badge-manager-panel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
export function BadgeRow({
  row,
  saving,
  onEdit,
  onSave,
  onRemove,
}: {
  row: BadgeDraft;
  saving: boolean;
  onEdit: (code: string, field: keyof BadgeCatalogItem, value: string | number | boolean) => void;
  onSave: (row: BadgeDraft) => void;
  onRemove: (row: BadgeDraft) => void;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  const input = (field: "code" | "labelEn" | "labelFr" | "labelEs", placeholder: string) => (
    <Input
      value={row[field]}
      aria-label={placeholder}
      placeholder={placeholder}
      onChange={(event) => onEdit(row.originalCode, field, event.target.value)}
    />
  );
  return (
    <div
      key={row.originalCode}
      className="grid min-w-0 gap-3 rounded-lg border border-border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(100px,1fr)_repeat(3,minmax(120px,1.2fr))_minmax(58px,0.5fr)_minmax(340px,3fr)] lg:items-center"
    >
      {input("code", `${t("admin.badgeCode")} (${t("admin.badgeCodeHelp")})`)}
      {input("labelEn", t("admin.badgeEnglish"))}
      {input("labelFr", t("admin.badgeFrench"))}
      {input("labelEs", t("admin.badgeSpanish"))}
      <Input
        type="number"
        min="0"
        max="65535"
        value={row.sortOrder}
        aria-label={t("admin.badgeOrder")}
        onChange={(event) => onEdit(row.originalCode, "sortOrder", Number(event.target.value))}
      />
      <div className="flex min-w-0 items-center justify-between gap-2 whitespace-nowrap sm:col-span-2 lg:col-span-1">
        <label className="flex shrink-0 items-center gap-2 text-sm">
          <Checkbox
            checked={row.active}
            onCheckedChange={(checked) => onEdit(row.originalCode, "active", checked === true)}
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
            disabled={saving}
            onClick={() => void onSave(row)}
          >
            <Save />
          </Button>
          <Button
            type="button"
            size="icon"
            className="size-8"
            variant="outline"
            disabled={saving || row.assignedCount > 0}
            title={row.assignedCount > 0 ? t("admin.badgeDeleteInUse") : t("common.delete")}
            aria-label={t("common.delete")}
            onClick={() => void onRemove(row)}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    </div>
  );
}
