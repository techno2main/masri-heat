import { defaultLanguage, languageCodes } from "@/i18n/languages";
export type { Language } from "@/i18n/languages";
// Centralized application configuration for the API-backed app.
export const APP_CONFIG = {
  name: "MASRI HEAT",
  tagline: "One community. One universe.",
  artist: "Ellene Masri",
  defaultLanguage: defaultLanguage,
  languages: languageCodes,
  dataSource: (import.meta.env["VITE_DATA_SOURCE"] ?? "api") as "mock" | "api",
  apiBaseUrl: import.meta.env["VITE_API_BASE_URL"] ?? "/api/v1",
  currency: "USD",
  premiumPlans: { monthly: 9.99, annual: 89 },
};
export type Role = "visitor" | "member" | "premium" | "admin" | "ellene";
