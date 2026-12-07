export type Comment = { id: string; authorId: string; text: string; createdAt: string };

export type PostCategory = string;

export type Post = {
  id: string;
  authorId: string;
  text: string;
  image?: string;
  mediaUrl?: string | null;
  mediaType?: "image" | "video";
  mediaPositionX?: number;
  mediaPositionY?: number;
  mediaZoom?: number;
  category: PostCategory;
  categoryTitle?: string;
  categoryTitleFr?: string;
  createdAt: string;
  reactions: number;
  comments: Comment[];
  commentsCount?: number;
  reacted?: boolean;
};
