import type { Newsletter } from "../types";
import { IMG } from "../images";

export const NEWSLETTERS: Newsletter[] = [
  {
    id: "papyrus-14",
    issue: 14,
    title: "The Gold Standard",
    subtitle: "A rebuilt Sanctuary, two LIVEs on two hemispheres, and the art that started it all.",
    date: "2026-11-27",
    cover: IMG.sanctuary,
    readingMinutes: 4,
    authorId: "ellene",
    blocks: [
      {
        kind: "intro",
        text: "Welcome back to the Temple. November has been loud, golden and full of firsts. Here is everything the community needs to know before December opens its doors.",
      },
      { kind: "heading", text: "A new chapter for the Sanctuary" },
      {
        kind: "paragraph",
        text: "The Sanctuary has been rebuilt from the inside out. Behind the Gold, Part I is now streaming for Premium members, with three more parts before the end of the year — each one cut from studio footage nobody outside this room has seen.",
      },
      {
        kind: "image",
        src: IMG.elleneStage,
        caption: "Studio session, November 2026 — photographed by the community team.",
      },
      {
        kind: "quote",
        text: "We built this place so nobody has to arrive alone. Every message, every drawing, every late-night LIVE is part of the same temple.",
        author: "Ellene",
      },
      { kind: "heading", text: "One weekend, two hemispheres" },
      {
        kind: "paragraph",
        text: "Friday Night LIVE returns on 28 November at 20:00 UTC. Requests open an hour early, and the community choir joins for the encore. A sunrise edition follows in December for our members in Asia and Oceania.",
      },
      {
        kind: "list",
        title: "On the calendar",
        items: [
          "28 Nov — Friday Night TikTok LIVE, 20:00 UTC",
          "3 Dec — Fan Art Exhibition: Gods & Signals",
          "7 Dec — Sanctuary Premiere: Behind the Gold",
        ],
      },
      { kind: "link", label: "Open the events calendar", to: "/events" },
      { kind: "heading", text: "The Wall never sleeps" },
      {
        kind: "paragraph",
        text: "More than 800 posts this month. The fan art thread turned into a full exhibition, the AI Gallery gained a new collection, and the translation volunteers shipped subtitles for the November LIVE within 48 hours.",
      },
      { kind: "link", label: "Visit The Agora", to: "/wall" },
      {
        kind: "paragraph",
        text: "Thank you for keeping the flame. See you on the Wall, and on Friday under the gold light.",
      },
    ],
  },
  {
    id: "papyrus-13",
    issue: 13,
    title: "Songs from the River",
    subtitle:
      "An acoustic session by the Nile, subtitles in five languages, and a first look at the winter collection.",
    date: "2026-11-13",
    cover: IMG.pyramidCity,
    readingMinutes: 3,
    authorId: "ellene",
    blocks: [
      {
        kind: "intro",
        text: "Thirteen editions. Thirteen letters carried from the Temple to your inbox. This one smells like river water and rehearsal rooms.",
      },
      { kind: "heading", text: "An acoustic session under the stars" },
      {
        kind: "paragraph",
        text: "On 14 November the acoustic session was recorded outdoors: one microphone, one lamp, and a very patient neighbour. The full session arrives in the Sanctuary next week, and a teaser is already on the Wall.",
      },
      {
        kind: "image",
        src: IMG.templeHero,
        caption: "The outdoor set, lit by a single lamp.",
      },
      {
        kind: "quote",
        text: "Some songs only make sense when you can hear the night behind them.",
        author: "Ellene",
      },
      { kind: "heading", text: "The archive speaks five languages" },
      {
        kind: "list",
        title: "New subtitle tracks",
        items: [
          "English, French, Spanish, Arabic and Portuguese",
          "Proofread by nine community volunteers",
          "Available in the Sanctuary for every Premium member",
        ],
      },
      { kind: "link", label: "Watch in the Secret Chamber", to: "/ellene" },
      { kind: "heading", text: "Winter collection, first stitch" },
      {
        kind: "paragraph",
        text: "The Bazaar team shared the first sketches of the winter drop: linen, gold thread and a cartouche print. Members vote on the final design at The Sphinx this week.",
      },
      { kind: "link", label: "Vote at The Sphinx", to: "/oracle" },
    ],
  },
  {
    id: "papyrus-12",
    issue: 12,
    title: "The Signal and the Scarab",
    subtitle: "How the community built a gallery in a month, and what comes next for AI art.",
    date: "2026-10-30",
    cover: IMG.anubis,
    readingMinutes: 3,
    authorId: "ellene",
    blocks: [
      {
        kind: "intro",
        text: "October closed with 120 new creations in the AI Gallery. This letter is about the people behind them.",
      },
      { kind: "heading", text: "Guardian of the Signal" },
      {
        kind: "paragraph",
        text: "MORENA's obsidian Anubis became the most reacted piece of the month: forty iterations, one gold gradient, and a thread that turned into a tutorial for half the gallery.",
      },
      {
        kind: "image",
        src: IMG.scarab,
        caption: "Signal Scarab — one of the four featured pieces of the month.",
      },
      { kind: "heading", text: "What the curators noticed" },
      {
        kind: "list",
        title: "Three things the gallery taught us this month",
        items: [
          "Constraint breeds style: a shared palette made the collection feel intentional.",
          "Credits matter: every piece now lists its tool and its creator.",
          "The best prompts are conversations, not commands.",
        ],
      },
      {
        kind: "quote",
        text: "Give people a frame and they will paint the whole temple inside it.",
        author: "The curators",
      },
      { kind: "link", label: "Explore the AI Gallery", to: "/gallery" },
    ],
  },
  {
    id: "papyrus-11",
    issue: 11,
    title: "Doors, Keys and Invitations",
    subtitle: "Welcome to the first Papyrus. Here is how the Temple works.",
    date: "2026-10-09",
    cover: IMG.templeHero,
    readingMinutes: 2,
    authorId: "ellene",
    blocks: [
      {
        kind: "intro",
        text: "This is the first edition of Papyrus, the letter of MASRI HEAT. Three editions later it still says the same thing: you are here because someone thought of you.",
      },
      { kind: "heading", text: "A private place, on purpose" },
      {
        kind: "paragraph",
        text: "Membership is by invitation. There is no public feed, no algorithm and no advertising. Everything shared here stays here, and every member agrees to keep it that way.",
      },
      {
        kind: "list",
        title: "House rules, short version",
        items: [
          "Be generous with credit and kind with feedback.",
          "Never share member content outside the Temple.",
          "Report, don't escalate: moderators are one message away.",
        ],
      },
      { kind: "heading", text: "Where to begin" },
      {
        kind: "paragraph",
        text: "Start with the Wall, then open the events calendar. If you create, the AI Gallery has a shelf waiting for you.",
      },
      { kind: "link", label: "Say hello on the Wall", to: "/wall" },
      { kind: "quote", text: "One community. One universe.", author: "Ellene" },
    ],
  },
];
