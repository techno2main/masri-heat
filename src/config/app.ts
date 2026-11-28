// Centralized application configuration. Swap DATA_SOURCE to "api" once the PHP REST API exists.
export const APP_CONFIG = {
  name: "MASRI HEAT",
  tagline: "One community. One universe.",
  artist: "Ellene Masri",
  defaultLanguage: "en" as const,
  languages: ["en", "fr"] as const,
  // Bumped whenever the seeded member list changes: stale demo sessions are invalidated.
  storageKey: "masri-heat-demo-v2",
  dataSource: "mock" as "mock" | "api",
  apiBaseUrl: "/api/v1", // future PHP 8.5 REST API on OVH
  currency: "USD",
  premiumPlans: { monthly: 9.99, annual: 89 },
};
export type Language = (typeof APP_CONFIG.languages)[number];
export type Role = "visitor" | "member" | "premium" | "admin" | "ellene";
