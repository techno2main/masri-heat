import type { ReactNode } from "react";
import type { TranslationKey } from "@/i18n/en";
import type { ModerationPost } from "@/components/mh/admin/management/moderation-post";
import { fmtDateTime } from "@/lib/format";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { Button } from "@/components/ui/button";

export function ModerationPostList({
  posts,
  lang,
  focusId,
  t,
  statusLabel,
  history,
  onToggleHistory,
  reason,
}: {
  posts: ModerationPost[];
  lang: string;
  focusId: string;
  t: (key: TranslationKey) => string;
  statusLabel: (status: string) => string;
  history: (id: string) => ReactNode;
  onToggleHistory: (id: string) => void;
  reason: (id: string, status: string) => ReactNode;
}) {
  return (
    <ul className="space-y-3">
      {posts.map((post) => (
        <li
          id={`admin-moderation-${post.id}`}
          key={post.id}
          className={`space-y-3 rounded-xl border border-border bg-card p-4 ${focusId === post.id ? "ring-2 ring-primary" : ""}`}
        >
          <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {post.authorName} (@{post.authorUsername}) ·{" "}
              {t(`wall.filter.${post.category}` as TranslationKey)}
            </span>
            <span>
              {fmtDateTime(post.createdAt, lang as "en" | "fr")} · {statusLabel(post.status)}
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={() => onToggleHistory(post.id)}>
            {t("admin.moderationHistory")}
          </Button>
          {history(post.id)}
          <p className="whitespace-pre-wrap text-sm">{post.text}</p>
          {post.image && (
            <MediaPreview
              src={post.mediaType === "video" ? (post.mediaUrl ?? post.image) : post.image}
              type={post.mediaType ?? "image"}
              alt={post.text.slice(0, 100)}
              className="max-h-56 rounded-lg"
            />
          )}
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            {reason(post.id, post.status)}
          </div>
        </li>
      ))}
    </ul>
  );
}
