import { languages } from "@/i18n/languages";
import type { Language } from "@/config/app";
import type { Gender } from "@/data/types";
const loc = (l: Language) => languages[l]?.locale ?? l;
export const fmtDate = (iso: string, l: Language) =>
  new Intl.DateTimeFormat(loc(l), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
export const fmtDateTime = (iso: string, l: Language) =>
  new Intl.DateTimeFormat(loc(l), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(iso)) + " UTC";
export const fmtMoney = (n: number, l: Language) =>
  new Intl.NumberFormat(loc(l), { style: "currency", currency: "USD" }).format(n);
export const fmtNumber = (n: number, l: Language) => new Intl.NumberFormat(loc(l)).format(n);
export const pageHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} — MASRI HEAT` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — MASRI HEAT` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});

/** Gender marker displayed before member names: 🔥 for men, 🪭 for women. */
export const genderMark = (member: { gender?: Gender }) =>
  member.gender === "male" ? "🔥 " : member.gender === "female" ? "🪭 " : "";
