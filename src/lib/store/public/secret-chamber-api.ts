import type { Announcement, GalleryItem, PremiumItem } from "@/data/types";
import type { Role } from "@/config/app";
import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import { fetchMembers } from "./public-api-utils";

export async function loadSecretChamberData(role: Role): Promise<Partial<State>> {
  const canViewExclusive = role === "premium" || role === "admin" || role === "ellene";
  const [announcements, membersData, sanctuary, premium] = await Promise.all([
    api.get<Announcement[]>("/announcements"),
    fetchMembers(),
    canViewExclusive
      ? api.getPage<GalleryItem>("/gallery?section=sanctuary&per_page=50")
      : Promise.resolve({ data: [] as GalleryItem[] }),
    canViewExclusive
      ? api.get<PremiumItem[]>("/premium-items")
      : Promise.resolve([] as PremiumItem[]),
  ]);
  return {
    announcements,
    membersData,
    sanctuaryCreations: sanctuary.data,
    premium,
  };
}
