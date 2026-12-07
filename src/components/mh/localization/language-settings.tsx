import type { FormEvent, Dispatch, SetStateAction } from "react";
import type { LanguageDefinition } from "@/i18n/languages";
import { useStore } from "@/lib/store-context";
import { Languages as LanguagesIcon, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
export function LanguageSettings({
  codes,
  languages,
  language,
  setLanguage,
  toggleLanguage,
  addLanguage,
  newCode,
  setNewCode,
  newName,
  setNewName,
  newFlag,
  setNewFlag,
  formError,
}: {
  codes: string[];
  languages: Record<string, LanguageDefinition>;
  language: string;
  setLanguage: (code: string) => void;
  toggleLanguage: (code: string) => void;
  addLanguage: (event: FormEvent<HTMLFormElement>) => void;
  newCode: string;
  setNewCode: Dispatch<SetStateAction<string>>;
  newName: string;
  setNewName: Dispatch<SetStateAction<string>>;
  newFlag: string;
  setNewFlag: Dispatch<SetStateAction<string>>;
  formError: string;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <LanguagesIcon className="size-4 text-primary" aria-hidden="true" />
        <h2 className="font-display text-lg text-primary">{t("admin.languagesTitle")}</h2>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {codes.map((code) => {
          const entry = languages[code]!;
          return (
            <div
              key={code}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
            >
              <button
                type="button"
                className="flex min-w-0 items-center gap-2 text-left"
                onClick={() => setLanguage(code)}
                aria-pressed={language === code}
              >
                <span className="text-lg" aria-hidden="true">
                  {entry.flag}
                </span>
                <span className="truncate text-sm">
                  {entry.name} <span className="text-muted-foreground">({code})</span>
                </span>
              </button>
              <button
                type="button"
                className={`shrink-0 rounded-full px-2 py-1 text-xs ${entry.active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
                onClick={() => toggleLanguage(code)}
                aria-label={`${entry.active ? t("admin.languagesDisable") : t("admin.languagesEnable")} ${entry.name}`}
              >
                {entry.active ? t("admin.languagesActive") : t("admin.languagesInactive")}
              </button>
            </div>
          );
        })}
      </div>
      <form
        className="grid gap-2 sm:grid-cols-[7rem_minmax(0,1fr)_5rem_auto]"
        onSubmit={addLanguage}
      >
        <div>
          <Label htmlFor="language-code">{t("admin.languagesCode")}</Label>
          <Input
            id="language-code"
            value={newCode}
            onChange={(event) => setNewCode(event.target.value)}
            placeholder="es"
            maxLength={5}
          />
        </div>
        <div>
          <Label htmlFor="language-name">{t("admin.languagesName")}</Label>
          <Input
            id="language-name"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Español"
          />
        </div>
        <div>
          <Label htmlFor="language-flag">{t("admin.languagesFlag")}</Label>
          <Input
            id="language-flag"
            value={newFlag}
            onChange={(event) => setNewFlag(event.target.value)}
            maxLength={8}
          />
        </div>
        <Button type="submit" className="mt-auto">
          <Plus className="mr-1 size-4" />
          {t("admin.languagesAdd")}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">{t("admin.languagesNote")}</p>
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
    </section>
  );
}
