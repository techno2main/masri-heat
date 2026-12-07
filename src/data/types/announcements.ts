export type Announcement = {
  id: string;
  createdBy?: string;
  title: string;
  body: string;
  date: string;
  image?: string;
  mediaId?: string | null;
  mediaUrl?: string | null;
  mediaType?: "image" | "video";
  kind: "news" | "announcement" | "photo" | "video";
};
