import { NativeTextarea } from "@/components/ui/native-fields";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Plus, Search, Languages as LanguagesIcon } from "lucide-react";
import { en } from "@/i18n/en";
import type { TranslationKey } from "@/i18n/en";
import {
  getLanguage,
  getLanguages,
  getTranslationModified,
  getTranslationValue,
  saveLanguage,
  saveTranslation,
} from "@/i18n/languages";
import { useStore } from "@/lib/store-context";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type SortMode = "alpha" | "recent";

function keyType(key: string) {
  const lower = key.toLowerCase();
  if (lower.includes("seo") || lower.includes("meta")) return "seo";
  if (/(error|invalid|failed|failure|denied|forbidden|empty|missing|required)/.test(lower))
    return "error";
  if (/(button|submit|save|cancel|delete|create|edit|retry|add|publish|send|verify)/.test(lower))
    return "action";
  return "text";
}

export function LanguageManagerPanel() {
  const { t, lang } = useStore((store) => ({ t: store.t, lang: store.state.lang }));
  const [query, setQuery] = useState("");
  const [pageFilter, setPageFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [language, setLanguage] = useState("fr");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState<SortMode>("alpha");
  const [openPages, setOpenPages] = useState<string[]>([]);
  const [closedPages, setClosedPages] = useState<string[]>([]);
  const [languages, setLanguages] = useState(getLanguages);
  const [modified, setModified] = useState(getTranslationModified);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newFlag, setNewFlag] = useState("🌐");
  const [formError, setFormError] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const savedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(savedTimer.current), []);

  const codes = Object.keys(languages).sort((a, b) => a.localeCompare(b));
  const pages = useMemo(
    () => [...new Set(Object.keys(en).map((key) => key.split(".")[0] ?? "common"))].sort(),
    [],
  );
  const categories = useMemo(
    () =>
      [
        ...new Set(
          Object.keys(en)
            .filter((key) => pageFilter === "all" || key.startsWith(`${pageFilter}.`))
            .map((key) => key.split(".")[1] ?? "general"),
        ),
      ].sort(),
    [pageFilter],
  );
  const keys = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return Object.keys(en)
      .filter((key) => pageFilter === "all" || key.startsWith(`${pageFilter}.`))
      .filter((key) => categoryFilter === "all" || key.split(".")[1] === categoryFilter)
      .filter((key) => {
        if (!needle) return true;
        return [key, en[key as keyof typeof en], getTranslationValue(language, key)].some((value) =>
          value.toLocaleLowerCase().includes(needle),
        );
      })
      .filter((key) => statusFilter !== "missing" || !getTranslationValue(language, key).trim())
      .sort((a, b) =>
        sort === "recent"
          ? (modified[`${language}:${b}`] ?? 0) - (modified[`${language}:${a}`] ?? 0) ||
            a.localeCompare(b)
          : a.localeCompare(b),
      );
  }, [categoryFilter, language, modified, pageFilter, query, sort, statusFilter]);
  const keysByPage = useMemo(
    () =>
      pages
        .map((page) => ({ page, keys: keys.filter((key) => key.startsWith(`${page}.`)) }))
        .filter((group) => group.keys.length),
    [keys, pages],
  );

  function addLanguage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = newCode.trim().toLowerCase();
    if (!/^[a-z]{2,3}(?:-[a-z]{2})?$/.test(code) || languages[code]) {
      setFormError(t("admin.languagesInvalidCode"));
      return;
    }
    if (!newName.trim()) {
      setFormError(t("admin.languagesNameRequired"));
      return;
    }
    saveLanguage({ code, name: newName.trim(), flag: newFlag.trim() || "🌐", active: true });
    setNewCode("");
    setNewName("");
    setNewFlag("🌐");
    setFormError("");
    setLanguage(code);
    setLanguages(getLanguages());
    setModified(getTranslationModified());
  }

  function toggleLanguage(code: string) {
    const entry = getLanguage(code);
    const enabled = Object.values(getLanguages()).filter((value) => value.active).length;
    if (entry.active && enabled <= 1) {
      setFormError(t("admin.languagesKeepOneActive"));
      return;
    }
    saveLanguage({ code, name: entry.name, flag: entry.flag, active: !entry.active });
    setFormError("");
    setLanguages(getLanguages());
    setModified(getTranslationModified());
  }

  function saveValue(key: string, value: string) {
    if (value === getTranslationValue(language, key)) return;
    saveTranslation(language, key, value);
    setSavedKey(key);
    setModified(getTranslationModified());
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(
      () => setSavedKey((current) => (current === key ? "" : current)),
      1500,
    );
  }

  return (
    <div className="space-y-5">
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

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg text-primary">{t("admin.translationsTitle")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("admin.translationsCount", { count: keys.length })}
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
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              className="pl-9"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("admin.translationsSearch")}
            />
          </div>
          <Select
            value={pageFilter}
            onValueChange={(value) => {
              setPageFilter(value);
              setCategoryFilter("all");
            }}
          >
            <SelectTrigger aria-label={t("admin.translationsPage")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("admin.translationsAllPages")}</SelectItem>
              {pages.map((page) => (
                <SelectItem key={page} value={page}>
                  {page}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger aria-label={t("admin.translationsCategory")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("admin.translationsAllCategories")}</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger aria-label={t("admin.translationsStatus")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("admin.translationsAllStatus")}</SelectItem>
                <SelectItem value="missing">{t("admin.translationsMissingOnly")}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={(value) => setSort(value as SortMode)}>
              <SelectTrigger aria-label={t("admin.translationsSort")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="alpha">{t("admin.translationsSortAlpha")}</SelectItem>
                <SelectItem value="recent">{t("admin.translationsSortRecent")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          {keysByPage.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              {t("admin.translationsEmpty")}
            </p>
          ) : (
            keysByPage.map(({ page, keys: pageKeys }) => {
              const autoOpen = pageFilter !== "all" || keysByPage.length === 1;
              const isOpen = closedPages.includes(page)
                ? false
                : autoOpen || openPages.includes(page);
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
                                      new Date(modified[`${language}:${key}`]!).toLocaleDateString(
                                        lang,
                                      )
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
      </section>
    </div>
  );
}
