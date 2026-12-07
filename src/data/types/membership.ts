export type PremiumItem = {
  id: string;
  title: string;
  kind: "video" | "bts" | "creation" | "announcement" | "collection";
  rubric?: "announcements" | "behind_the_scenes" | "creations";
  mediaType?: "image" | "video";
  mediaUrl?: string;
  mediaId?: string | null;
  assetId?: string | null;
  status?: "draft" | "published" | "archived";
  image: string;
  duration?: string;
  description: string;
};
