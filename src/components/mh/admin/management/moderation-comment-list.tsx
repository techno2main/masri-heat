import type { ReactNode } from "react";
import type { TranslationKey } from "@/i18n/en";
import type { ModerationComment } from "@/components/mh/admin/management/moderation-comment";
import { fmtDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";

export function ModerationCommentList({
  comments,
  lang,
  focusId,
  t,
  statusLabel,
  history,
  onToggleHistory,
  reason,
}: {
  comments: ModerationComment[];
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
      {comments.map((comment) => (
        <li
          id={`admin-moderation-${comment.id}`}
          key={comment.id}
          className={`space-y-3 rounded-xl border border-border bg-card p-4 ${focusId === comment.id ? "ring-2 ring-primary" : ""}`}
        >
          <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {comment.authorName} (@{comment.authorUsername}) · {t("admin.moderationWall")}
            </span>
            <span>
              {fmtDateTime(comment.createdAt, lang as "en" | "fr")} · {statusLabel(comment.status)}
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={() => onToggleHistory(comment.id)}>
            {t("admin.moderationHistory")}
          </Button>
          {history(comment.id)}
          <p className="whitespace-pre-wrap text-sm">{comment.text}</p>
          <div className="rounded-lg bg-muted/50 p-3 text-xs">
            <span className="font-medium">
              {t("admin.moderationContext")} ·{" "}
              {t(`wall.filter.${comment.postCategory}` as TranslationKey)} ·{" "}
              {statusLabel(comment.postStatus)}
            </span>
            <p className="mt-1 line-clamp-3">{comment.postText}</p>
            <a
              className="mt-2 inline-block text-primary underline"
              href={`/wall#post-${comment.postId}`}
            >
              {comment.postId}
            </a>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            {reason(comment.id, comment.status)}
          </div>
        </li>
      ))}
    </ul>
  );
}
