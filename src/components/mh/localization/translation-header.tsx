import type { LanguageDefinition } from "@/i18n/languages";
import { useStore } from "@/lib/store-context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
export function TranslationHeader({
  language,
  codes,
  languages,
  setLanguage,
  count,
}: {
  language: string;
  codes: string[];
  languages: Record<string, LanguageDefinition>;
  setLanguage: (code: string) => void;
  count: number;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-lg text-primary">{t("admin.translationsTitle")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("admin.translationsCount", { count: count })}
        </p>
      </div>
      <Select value={language} onValueChange={setLanguage}>
        <SelectTrigger className="w-48" aria-label={t("admin.translationsLanguage")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {codes.map((code) => (
            <SelectItem key={code} value={code}>
              {languages[code]?.flag} {languages[code]?.name} ({code})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
