import { en } from "./en.ts";
import { fr } from "./fr.ts";
import { es } from "./es.ts";

export type Language = string;
export type LanguageDefinition = {
  locale: string;
  name: string;
  flag: string;
  active: boolean;
  words: Record<string, string>;
  custom: boolean;
};

export const defaultLanguage: Language = "en";
export const languageStorageKey = "masri-heat-language";
export const languageConfigStorageKey = "masri-heat-language-config";
export const translationStorageKey = "masri-heat-translations";
export const translationModifiedStorageKey = "masri-heat-translations-modified";

const base: Record<string, LanguageDefinition> = {
  en: { locale: "en-US", name: "English", flag: "🇺🇸", active: true, words: en, custom: false },
  fr: { locale: "fr-FR", name: "Français", flag: "🇫🇷", active: true, words: fr, custom: false },
  es: { locale: "es-ES", name: "Español", flag: "🇪🇸", active: true, words: es, custom: false },
};

type StoredLanguage = Pick<LanguageDefinition, "name" | "flag" | "active"> & {
  locale?: string;
};
type StoredLanguages = Record<string, StoredLanguage>;
type StoredTranslations = Record<string, Record<string, string>>;
type StoredModified = Record<string, number>;
export type LanguageRegistrySnapshot = {
  settings: StoredLanguages;
  translations: StoredTranslations;
  modified: StoredModified;
};

let settings: StoredLanguages = {};
let translations: StoredTranslations = {};
let modified: StoredModified = {};

export function configureLanguageRegistry(snapshot: Partial<LanguageRegistrySnapshot>) {
  settings = snapshot.settings ?? {};
  translations = snapshot.translations ?? {};
  modified = snapshot.modified ?? {};
}

export function getLanguageRegistrySnapshot(): LanguageRegistrySnapshot {
  return { settings, translations, modified };
}

function announceLanguageChange() {
  window.dispatchEvent(new Event("mh-language-config-changed"));
}

export function getLanguages(): Record<string, LanguageDefinition> {
  const result: Record<string, LanguageDefinition> = {};
  for (const [code, language] of Object.entries(base)) {
    result[code] = {
      ...language,
      ...settings[code],
      words: { ...language.words, ...(translations[code] ?? {}) },
    };
  }
  for (const [code, config] of Object.entries(settings)) {
    if (result[code]) continue;
    result[code] = {
      locale: config.locale || code,
      name: config.name,
      flag: config.flag,
      active: config.active,
      words: translations[code] ?? {},
      custom: true,
    };
  }
  return result;
}

export function getLanguageCodes(activeOnly = true): Language[] {
  return Object.entries(getLanguages())
    .filter(([, language]) => !activeOnly || language.active)
    .map(([code]) => code);
}

export function getLanguage(code: Language): LanguageDefinition {
  return (
    getLanguages()[code] ?? {
      locale: code || "en-US",
      name: code,
      flag: "🌐",
      active: false,
      words: {},
      custom: true,
    }
  );
}

export function saveLanguage(config: {
  code: string;
  name: string;
  flag: string;
  active: boolean;
}) {
  settings = {
    ...settings,
    [config.code]: {
      ...settings[config.code],
      name: config.name,
      flag: config.flag,
      active: config.active,
      locale: settings[config.code]?.locale ?? config.code,
    },
  };
  announceLanguageChange();
}

export function saveTranslation(code: string, key: string, value: string) {
  translations = { ...translations, [code]: { ...translations[code], [key]: value } };
  modified = { ...modified, [`${code}:${key}`]: Date.now() };
  announceLanguageChange();
}

export function getTranslationModified(): StoredModified {
  return modified;
}

export function getTranslationValue(code: string, key: string): string {
  const language = getLanguage(code);
  if (Object.hasOwn(language.words, key)) return language.words[key] ?? "";
  return "";
}

export function translate(code: string, key: string): string {
  const value = getTranslationValue(code, key);
  if (value) return value;
  return en[key as keyof typeof en] ?? key;
}

export const languages = new Proxy(base, {
  get(target, property: string) {
    if (typeof property !== "string") return undefined;
    return getLanguages()[property] ?? target[property];
  },
});

export const languageCodes = Object.keys(base) as Language[];

export function preferredLanguage(saved?: string | null): Language {
  if (saved && getLanguageCodes().includes(saved)) return saved;
  return getLanguageCodes()[0] ?? defaultLanguage;
}
