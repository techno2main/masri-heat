import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { en } from "@/i18n/en";
import {
  getLanguage,
  getLanguages,
  getTranslationModified,
  getTranslationValue,
  saveLanguage,
  saveTranslation,
} from "@/i18n/languages";
import { useStore } from "@/lib/store-context";
import { LanguageSettings } from "./language-settings";
import { TranslationHeader } from "./translation-header";
import { TranslationFilters } from "./translation-filters";
import { TranslationGroups } from "./translation-groups";
type SortMode = "alpha" | "recent";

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
      <LanguageSettings
        codes={codes}
        languages={languages}
        language={language}
        setLanguage={setLanguage}
        toggleLanguage={toggleLanguage}
        addLanguage={addLanguage}
        newCode={newCode}
        setNewCode={setNewCode}
        newName={newName}
        setNewName={setNewName}
        newFlag={newFlag}
        setNewFlag={setNewFlag}
        formError={formError}
      />

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <TranslationHeader
          language={language}
          codes={codes}
          languages={languages}
          setLanguage={setLanguage}
          count={keys.length}
        />
        <TranslationFilters
          query={query}
          setQuery={setQuery}
          pageFilter={pageFilter}
          setPageFilter={setPageFilter}
          pages={pages}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          categories={categories}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          sort={sort}
          setSort={setSort}
        />

        <TranslationGroups
          keysByPage={keysByPage}
          pageFilter={pageFilter}
          closedPages={closedPages}
          setClosedPages={setClosedPages}
          openPages={openPages}
          setOpenPages={setOpenPages}
          language={language}
          languages={languages}
          saveValue={saveValue}
          savedKey={savedKey}
          modified={modified}
          lang={lang}
        />
      </section>
    </div>
  );
}
