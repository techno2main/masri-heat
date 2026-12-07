import type { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ModerationActions({
  id,
  status,
  reason,
  t,
  onReasonChange,
  onAction,
}: {
  id: string;
  status: string;
  reason: string;
  t: (key: TranslationKey) => string;
  onReasonChange: (value: string) => void;
  onAction: (action: "hide" | "restore" | "remove") => void;
}) {
  return (
    <>
      <Label className="space-y-1">
        <span>{t("admin.moderationReason")}</span>
        <Textarea
          maxLength={1000}
          value={reason}
          placeholder={t("admin.moderationReasonPlaceholder")}
          onChange={(event) => onReasonChange(event.target.value)}
        />
      </Label>
      <div className="flex items-end gap-2">
        {status !== "hidden" && status !== "removed" && (
          <Button
            size="sm"
            variant="outline"
            disabled={!reason.trim()}
            onClick={() => onAction("hide")}
          >
            {t("admin.moderationHide")}
          </Button>
        )}
        {status !== "published" && (
          <Button
            size="sm"
            variant="outline"
            disabled={!reason.trim()}
            onClick={() => onAction("restore")}
          >
            {t("admin.moderationRestore")}
          </Button>
        )}
        {status !== "removed" && (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            disabled={!reason.trim()}
            onClick={() => onAction("remove")}
          >
            {t("admin.remove")}
          </Button>
        )}
      </div>
    </>
  );
}
