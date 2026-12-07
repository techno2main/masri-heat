import type { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";

export function ModerationPagination({
  page,
  totalPages,
  empty,
  t,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  empty: boolean;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  onPageChange: (page: number) => void;
}) {
  return (
    <>
      {empty && (
        <p className="rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">
          {t("admin.moderationEmpty")}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          {t("common.previous")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("admin.moderationPage", { page, total: totalPages })}
        </span>
        <Button
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          {t("common.next")}
        </Button>
      </div>
    </>
  );
}
