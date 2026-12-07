import type { EventItem } from "../types";
import { IMG } from "../images";

export const EVENTS: EventItem[] = [
  {
    id: "e1",
    kind: "tiktok_live",
    title: "Friday Night TikTok LIVE",
    description: "Weekly live session: requests, acoustic covers and Q&A with the community.",
    date: "2026-11-28T20:00:00Z",
    durationMin: 120,
    image: IMG.eventLive,
    attendees: 1840,
  },
  {
    id: "e2",
    kind: "community",
    title: "Fan Art Exhibition: Gods & Signals",
    description:
      "A virtual exhibition of member artworks inspired by Egyptian mythology. Voting opens during the event.",
    date: "2026-12-03T18:00:00Z",
    durationMin: 90,
    image: IMG.queen,
    attendees: 412,
  },
  {
    id: "e3",
    kind: "premiere",
    title: "Sanctuary Premiere: Behind the Gold",
    description:
      "Premium members watch a behind-the-scenes film together, followed by a live chat.",
    date: "2026-12-07T19:00:00Z",
    durationMin: 60,
    image: IMG.sanctuary,
    attendees: 286,
    premiumOnly: true,
  },
  {
    id: "e4",
    kind: "tiktok_live",
    title: "Sunday Sunrise LIVE",
    description: "Early morning live for our members in Asia and Oceania.",
    date: "2026-12-13T23:00:00Z",
    durationMin: 90,
    image: IMG.pyramidCity,
    attendees: 640,
  },
  {
    id: "e5",
    kind: "community",
    title: "Hieroglyph Workshop with Théo",
    description: "A member-led workshop: write your name in hieroglyphs, the right way.",
    date: "2026-12-17T17:30:00Z",
    durationMin: 60,
    image: IMG.scarab,
    attendees: 158,
  },
];
