// Centralized application configuration for the API-backed app.
export const APP_CONFIG = {
  name: "MASRI HEAT",
  tagline: "One community. One universe.",
  artist: "Ellene Masri",
  defaultLanguage: "en" as const,
  languages: ["en", "fr"] as const,
  dataSource: (import.meta.env["VITE_DATA_SOURCE"] ?? "api") as "mock" | "api",
  apiBaseUrl: import.meta.env["VITE_API_BASE_URL"] ?? "/api/v1",
  currency: "USD",
  premiumPlans: { monthly: 9.99, annual: 89 },
};
export type Language = (typeof APP_CONFIG.languages)[number];
export type Role = "visitor" | "member" | "premium" | "admin" | "ellene";
