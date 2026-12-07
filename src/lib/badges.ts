import type { Language } from "@/config/app";
import type { BadgeCatalogItem } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";

export function badgeLabel(
  code: string,
  lang: Language,
  catalog: BadgeCatalogItem[],
  translate: (key: TranslationKey) => string,
) {
  const badge = catalog.find((item) => item.code === code);
  if (badge) {
    if (lang.startsWith("fr")) return badge.labelFr;
    if (lang.startsWith("es")) return badge.labelEs;
    return badge.labelEn;
  }
  return translate(`badge.${code}` as TranslationKey);
}
