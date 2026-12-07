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

export type EventItem = {
  id: string;
  createdBy?: string;
  title: string;
  description: string;
  date: string; // ISO
  durationMin: number;
  kind: "tiktok_live" | "community" | "premiere";
  image: string;
  attendees: number;
  interested?: number;
  premiumOnly?: boolean;
  rsvp?: "going" | "interested" | null;
  status?: "scheduled" | "live" | "completed" | "cancelled";
};

export type Poll = {
  id: string;
  question: string;
  options: { id: string; label: string; votes: number }[];
  closesAt: string;
  closed?: boolean;
  myVote?: string | null;
};

export type Invitation = {
  id: number;
  code: string;
  recipientEmail: string | null;
  maxUses: number | null;
  usesCount: number;
  remainingUses: number | null;
  expiresAt: string | null;
  sentAt: string | null;
  lastRemindedAt: string | null;
  reminderCount: number;
  activatedMembers: { id: string; displayName: string; activatedAt: string }[];
  revokedAt: string | null;
  createdAt: string;
};

export type NotificationKind =
  "post" | "comment" | "reaction" | "event" | "announcement" | "premium" | "member_joined";
export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  text: string;
  createdAt: string;
  link: string;
  subjectType?: string | null;
  subjectId?: string | null;
  readAt?: string | null;
};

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

export type Product = {
  id: string;
  name: string;
  category: "apparel" | "jewelry" | "music" | "digital";
  digital: boolean;
  price: number;
  image: string;
  description: string;
  featured?: boolean;
};

export type Purchase = { id: string; label: string; amount: number; date: string };

/** Internal destinations a newsletter can point to (kept in sync with the route tree). */
export type NewsletterLink =
  | "/wall"
  | "/members"
  | "/events"
  | "/ellene"
  | "/sanctuary"
  | "/gallery"
  | "/oracle"
  | "/shop"
  | "/membership";

/** A newsletter edition is rendered from ordered blocks, never from raw HTML. */
export type NewsletterBlock =
  | { kind: "intro"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "quote"; text: string; author?: string }
  | { kind: "image"; src: string; caption?: string }
  | { kind: "list"; title?: string; items: string[] }
  | { kind: "link"; label: string; to: NewsletterLink };

export type Newsletter = {
  id: string;
  issue: number;
  title: string;
  subtitle: string;
  date: string; // ISO date
  cover: string;
  readingMinutes: number;
  authorId: string;
  blocks: NewsletterBlock[];
};

export type NewsletterSummary = Omit<Newsletter, "blocks">;
