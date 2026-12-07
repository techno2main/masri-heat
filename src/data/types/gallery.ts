export type GalleryItem = {
  id: string;
  title: string;
  type: "image" | "video";
  category: string;
  collection: string;
  collectionTitle?: string;
  image: string;
  mediaUrl?: string | null;
  creatorId: string;
  creatorName?: string | null;
  tool: string;
  description: string;
  createdAt: string;
  section?: "gallery" | "sanctuary";
  status?: "pending" | "published" | "removed";
};

export type GalleryCategory = { slug: string; title: string; titleFr: string; sortOrder: number };

export type GalleryCollection = {
  slug: string;
  title: string;
  titleFr: string;
  description: string;
  descriptionFr: string;
  sortOrder: number;
};
