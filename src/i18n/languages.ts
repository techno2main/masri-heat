import { en } from "./en.ts";
import { fr } from "./fr.ts";

export const languages = {
  en: { locale: "en-US", name: "English", words: en },
  fr: { locale: "fr-FR", name: "Français", words: fr },
} as const;
export type Language = keyof typeof languages;
export const languageCodes = Object.keys(languages) as Language[];
export const defaultLanguage: Language = "en";
export const languageStorageKey = "masri-heat-language";
export function preferredLanguage(): Language {
  try {
    const saved = localStorage.getItem(languageStorageKey);
    if (languageCodes.includes(saved as Language)) return saved as Language;
  } catch {
    /* Storage is optional. */
  }
  return defaultLanguage;
}
