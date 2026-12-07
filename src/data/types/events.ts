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
