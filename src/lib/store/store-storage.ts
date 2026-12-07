import {
  configureLanguageRegistry,
  getLanguageRegistrySnapshot,
  languageConfigStorageKey,
  translationModifiedStorageKey,
  translationStorageKey,
} from "@/i18n/languages";

export function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function readLocalString(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function loadLanguageRegistry() {
  configureLanguageRegistry({
    settings: readLocalJson(languageConfigStorageKey, {}),
    translations: readLocalJson(translationStorageKey, {}),
    modified: readLocalJson(translationModifiedStorageKey, {}),
  });
}

export function persistLanguageRegistry() {
  try {
    const snapshot = getLanguageRegistrySnapshot();
    localStorage.setItem(languageConfigStorageKey, JSON.stringify(snapshot.settings));
    localStorage.setItem(translationStorageKey, JSON.stringify(snapshot.translations));
    localStorage.setItem(translationModifiedStorageKey, JSON.stringify(snapshot.modified));
  } catch {
    /* Storage is optional in the demo. */
  }
}
