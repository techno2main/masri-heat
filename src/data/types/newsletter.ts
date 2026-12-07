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
