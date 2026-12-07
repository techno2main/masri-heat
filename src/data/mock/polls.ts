import type { Poll } from "../types";

export const POLLS: Poll[] = [
  {
    id: "o1",
    question: "Which cover should be next on the Friday LIVE?",
    closesAt: "2026-12-04T20:00:00Z",
    options: [
      { id: "a", label: "A slow piano ballad", votes: 412 },
      { id: "b", label: "An Arabic pop classic", votes: 538 },
      { id: "c", label: "A '90s R&B anthem", votes: 297 },
      { id: "d", label: "Surprise us", votes: 186 },
    ],
  },
  {
    id: "o2",
    question: "Theme for the next AI Gallery collection?",
    closesAt: "2026-12-10T20:00:00Z",
    options: [
      { id: "a", label: "Gods of the Underworld", votes: 221 },
      { id: "b", label: "Neon Nile", votes: 309 },
      { id: "c", label: "Queens of the Old Kingdom", votes: 344 },
    ],
  },
  {
    id: "o3",
    question: "Best time for the weekend LIVE?",
    closesAt: "2026-11-15T20:00:00Z",
    closed: true,
    options: [
      { id: "a", label: "Saturday evening (CET)", votes: 902 },
      { id: "b", label: "Sunday afternoon (CET)", votes: 611 },
    ],
  },
  {
    id: "o4",
    question: "Name for our community members?",
    closesAt: "2026-10-30T20:00:00Z",
    closed: true,
    options: [
      { id: "a", label: "Heat Keepers", votes: 1204 },
      { id: "b", label: "Masri Guardians", votes: 870 },
      { id: "c", label: "Sun Children", votes: 455 },
    ],
  },
];
