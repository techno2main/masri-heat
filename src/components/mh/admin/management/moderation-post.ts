import { Post } from "@/data/types";

export type ModerationPost = Post & { status: string; authorName: string; authorUsername: string };
