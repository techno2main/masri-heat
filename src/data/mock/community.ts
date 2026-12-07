import type { Post, Announcement } from "../types";
import { IMG } from "../images";

export const POSTS: Post[] = [
  {
    id: "p1",
    authorId: "debbie",
    category: "live",
    createdAt: "2026-11-28T09:12:00Z",
    reactions: 128,
    text: "Last night's live gave me chills. When she held that final note on the new chorus, the whole chat just stopped. Who else stayed until 3am?",
    comments: [
      {
        id: "c1",
        authorId: "sweetystar29",
        text: "Me!! My alarm this morning was brutal but worth it.",
        createdAt: "2026-11-28T09:40:00Z",
      },
      {
        id: "c2",
        authorId: "ronald",
        text: "Clip is up in the gallery thread, timestamp 1:42:10.",
        createdAt: "2026-11-28T10:05:00Z",
      },
    ],
  },
  {
    id: "p2",
    authorId: "morena",
    category: "ai",
    image: IMG.anubis,
    createdAt: "2026-11-27T20:30:00Z",
    reactions: 342,
    text: 'New piece for the AI Gallery: "Guardian of the Signal." Obsidian Anubis with circuit veins. Took 40 iterations to get the gold right.',
    comments: [
      {
        id: "c3",
        authorId: "jazzy",
        text: "The turquoise lines are insane. Wallpaper unlocked.",
        createdAt: "2026-11-27T21:02:00Z",
      },
    ],
  },
  {
    id: "p3",
    authorId: "teresamiamor3",
    category: "fanart",
    image: IMG.queen,
    createdAt: "2026-11-27T15:00:00Z",
    reactions: 211,
    text: "New illustration: Ellene as queen of the digital Nile. Thank you for the feedback on the previous version!",
    comments: [
      {
        id: "c4",
        authorId: "greg",
        text: "Superb. And the cartouche is correct this time 😉",
        createdAt: "2026-11-27T16:20:00Z",
      },
      {
        id: "c5",
        authorId: "swatta",
        text: "Beautiful! 🔥",
        createdAt: "2026-11-27T17:00:00Z",
      },
    ],
  },
  {
    id: "p4",
    authorId: "greg",
    category: "discussion",
    createdAt: "2026-11-26T18:45:00Z",
    reactions: 76,
    text: "Fun fact for the community: the scarab symbolized Khepri, the rising sun. Fitting for a fandom that lives on late-night lives and sunrise afterparties.",
    comments: [],
  },
  {
    id: "p5",
    authorId: "monica",
    category: "discussion",
    image: IMG.templeHero,
    createdAt: "2026-11-25T12:10:00Z",
    reactions: 94,
    text: "If MASRI HEAT were a real building, I'd base it on Karnak's hypostyle hall: 134 columns, one community. Sketches coming soon.",
    comments: [
      {
        id: "c6",
        authorId: "tyson",
        text: "Pinning this to the highlights. Love it.",
        createdAt: "2026-11-25T13:00:00Z",
      },
    ],
  },
  {
    id: "p6",
    authorId: "kelly",
    category: "live",
    createdAt: "2026-11-24T08:00:00Z",
    reactions: 58,
    text: "Subtitles for the November 20 live are ready in the Sanctuary. Thank you to everyone who helped proofread!",
    comments: [],
  },
];

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: "a1",
    kind: "announcement",
    title: "Welcome to the Temple",
    body: "Demo announcement: MASRI HEAT is now open to invited members. Explore, create and be kind to each other.",
    date: "2026-11-27",
    image: IMG.templeHero,
  },
  {
    id: "a2",
    kind: "news",
    title: "Studio sessions this winter",
    body: "Demo news item: new studio sessions are scheduled. Members will be the first to hear updates here.",
    date: "2026-11-22",
    image: IMG.elleneStage,
  },
  {
    id: "a3",
    kind: "photo",
    title: "Golden hour on set",
    body: "Demo photo set from a fictional photo shoot, shared with the community.",
    date: "2026-11-18",
    image: IMG.queen,
  },
  {
    id: "a4",
    kind: "video",
    title: "Rehearsal room preview",
    body: "Demo video preview: a short rehearsal teaser.",
    date: "2026-11-10",
    image: IMG.eventLive,
  },
];
