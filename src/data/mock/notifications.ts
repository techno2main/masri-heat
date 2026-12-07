import type { NotificationItem } from "../types";

export const NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n9",
    kind: "announcement",
    text: "Papyrus #14 is out: The Gold Standard",
    createdAt: "2026-11-28T10:30:00Z",
    link: "/newsletters",
  },
  {
    id: "n1",
    kind: "announcement",
    text: "Ellene posted a new announcement: Welcome to the Temple",
    createdAt: "2026-11-28T11:00:00Z",
    link: "/ellene",
  },
  {
    id: "n2",
    kind: "comment",
    text: "Ronald commented on Debbie's post",
    createdAt: "2026-11-28T10:05:00Z",
    link: "/wall",
  },
  {
    id: "n3",
    kind: "event",
    text: "Friday Night TikTok LIVE starts tonight at 9 PM",
    createdAt: "2026-11-28T09:00:00Z",
    link: "/events",
  },
  {
    id: "n4",
    kind: "reaction",
    text: "Jazzyj779 and 41 others reacted to a post you follow",
    createdAt: "2026-11-27T22:00:00Z",
    link: "/wall",
  },
  {
    id: "n5",
    kind: "premium",
    text: "New in the Sanctuary: Behind the Gold, Part I",
    createdAt: "2026-11-27T18:00:00Z",
    link: "/ellene",
  },
  {
    id: "n6",
    kind: "post",
    text: "MORENA shared a new AI creation",
    createdAt: "2026-11-27T20:30:00Z",
    link: "/gallery",
  },
  {
    id: "n7",
    kind: "post",
    text: "teresamiamor3 published new fan art",
    createdAt: "2026-11-27T15:00:00Z",
    link: "/wall",
  },
  {
    id: "n8",
    kind: "event",
    text: "Reminder: Fan Art Exhibition on December 3",
    createdAt: "2026-11-26T12:00:00Z",
    link: "/events",
  },
];
