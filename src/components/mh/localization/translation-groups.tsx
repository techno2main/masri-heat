import type { Dispatch, SetStateAction } from "react";
import { Check } from "lucide-react";
import { NativeTextarea } from "@/components/ui/native-fields";
import { en } from "@/i18n/en";
import type { TranslationKey } from "@/i18n/en";
import type { LanguageDefinition } from "@/i18n/languages";
import { useStore } from "@/lib/store-context";
import { getTranslationValue } from "@/i18n/languages";
function keyType(key: string) {
  const lower = key.toLowerCase();
  if (lower.includes("seo") || lower.includes("meta")) return "seo";
  if (/(error|invalid|failed|failure|denied|forbidden|empty|missing|required)/.test(lower))
    return "error";
  if (/(button|submit|save|cancel|delete|create|edit|retry|add|publish|send|verify)/.test(lower))
    return "action";
  return "text";
}
export function TranslationGroups({
  keysByPage,
  pageFilter,
  closedPages,
  setClosedPages,
  openPages,
  setOpenPages,
  language,
  languages,
  saveValue,
  savedKey,
  modified,
  lang,
}: {
  keysByPage: { page: string; keys: string[] }[];
  pageFilter: string;
  closedPages: string[];
  setClosedPages: Dispatch<SetStateAction<string[]>>;
  openPages: string[];
  setOpenPages: Dispatch<SetStateAction<string[]>>;
  language: string;
  languages: Record<string, LanguageDefinition>;
  saveValue: (key: string, value: string) => void;
  savedKey: string;
  modified: Record<string, string | number>;
  lang: string;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  return (
    <div className="space-y-2">
      {keysByPage.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {t("admin.translationsEmpty")}
        </p>
      ) : (
        keysByPage.map(({ page, keys: pageKeys }) => {
          const autoOpen = pageFilter !== "all" || keysByPage.length === 1;
          const isOpen = closedPages.includes(page) ? false : autoOpen || openPages.includes(page);
          return (
            <details key={page} className="group rounded-lg border border-border" open={isOpen}>
              <summary
                className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg bg-muted/40 px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden"
                onClick={(event) => {
                  event.preventDefault();
                  if (autoOpen) {
                    setClosedPages((current) =>
                      isOpen
                        ? [...new Set([...current, page])]
                        : current.filter((item) => item !== page),
                    );
                    return;
                  }
                  setOpenPages((current) =>
                    isOpen ? current.filter((item) => item !== page) : [...current, page],
                  );
                }}
              >
                <span>{page}</span>
                <span className="text-xs text-muted-foreground">
                  {t("admin.translationsSectionCount", { count: pageKeys.length })}
                </span>
              </summary>
              {isOpen && (
                <div className="overflow-x-auto border-t border-border">
                  <table className="w-full min-w-190 table-fixed text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="w-[22%] px-3 py-2">{t("admin.translationsKey")}</th>
                        <th className="w-[10%] px-3 py-2">{t("admin.translationsType")}</th>
                        <th className="w-[28%] px-3 py-2">{t("admin.translationsEnglish")}</th>
                        <th className="px-3 py-2">
                          {t("admin.translationsValue", {
                            language: languages[language]?.name ?? language,
                          })}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pageKeys.map((key) => {
                        const current = getTranslationValue(language, key);
                        const missing = !current.trim();
                        return (
                          <tr key={key} className={missing ? "bg-destructive/5" : ""}>
                            <td className="break-all px-3 py-2 align-top font-mono text-xs">
                              {key}
                            </td>
                            <td className="px-3 py-2 align-top text-xs text-muted-foreground">
                              {t(`admin.translationsType.${keyType(key)}` as TranslationKey)}
                            </td>
                            <td className="px-3 py-2 align-top text-muted-foreground">
                              {en[key as keyof typeof en]}
                            </td>
                            <td className="px-3 py-2 align-top">
                              <NativeTextarea
                                aria-label={`${key} ${languages[language]?.name ?? language}`}
                                className={`min-h-16 w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${missing ? "border-destructive/50 placeholder:text-destructive/70" : "border-border"}`}
                                defaultValue={current}
                                key={`${language}:${key}`}
                                placeholder={t("admin.translationsMissingPlaceholder")}
                                onBlur={(event) => saveValue(key, event.currentTarget.value)}
                              />
                              <span
                                className={`mt-1 flex items-center gap-1 text-[11px] ${missing ? "text-destructive" : "text-muted-foreground"}`}
                              >
                                {savedKey === key ? (
                                  <>
                                    <Check className="size-3" />
                                    {t("admin.translationsSaved")}
                                  </>
                                ) : missing ? (
                                  t("admin.translationsMissing")
                                ) : modified[`${language}:${key}`] ? (
                                  new Date(modified[`${language}:${key}`]!).toLocaleDateString(lang)
                                ) : (
                                  ""
                                )}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </details>
          );
        })
      )}
    </div>
  );
}
