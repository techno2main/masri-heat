import type { Role } from "@/config/app";

export type Gender = "male" | "female";

export const BADGE_CODES = [
  "official",
  "founder",
  "early",
  "moderator",
  "artist",
  "guardian",
  "security",
  "king",
  "oracle",
  "architect",
  "premium",
] as const;

export type Member = {
  id: string;
  displayName: string;
  username: string;
  gender?: Gender;
  bio: string;
  country: string;
  joinedAt: string;
  role: Exclude<Role, "visitor">;
  badges: string[];
  cover: string;
  avatar?: string | null;
  hue: number; // avatar monogram tint seed
  postsCount: number;
  official?: boolean;
  status?: "active" | "suspended" | "removed";
  isFavorite?: boolean;
  premiumOverride?: boolean;
  premiumSubscription?: boolean;
};

export type BadgeCatalogItem = {
  code: string;
  labelEn: string;
  labelFr: string;
  labelEs: string;
  sortOrder: number;
  active: boolean;
  assignedCount: number;
};
