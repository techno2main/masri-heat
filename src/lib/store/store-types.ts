import type {
  Announcement,
  EventItem,
  GalleryItem,
  Member,
  NewsletterSummary,
  Poll,
  Post,
  PremiumItem,
  Product,
  Purchase,
} from "@/data/types";
import type { State } from "@/lib/store-context";

export type HomePayload = {
  stats: { members: number; postsThisWeek: number; countries: number };
  posts: Post[];
  announcements: Announcement[];
  events: EventItem[];
  gallery: GalleryItem[];
  premium: PremiumItem[];
  homeTabs?: string[];
};

export type RoutePayload = Partial<State>;
export type MemberPage = { data: Member[] };
export type NewsletterPage = { data: NewsletterSummary[]; meta?: Record<string, unknown> };
export type ProductPage = { data: Product[] };
export type PurchasePage = { data: Purchase[] };
export type EventPage = { data: EventItem[]; meta?: Record<string, unknown> };
export type PollState = { polls: Poll[]; votes: Record<string, string> };
