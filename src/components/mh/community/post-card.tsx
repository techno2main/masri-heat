import { EmojiPicker } from "@/components/mh/community/emoji-picker";
import { Avatar, MemberName, RoleBadge } from "@/components/mh/layout/ui";
import { usePostCommentHighlight } from "@/components/mh/community/use-post-comment-highlight";
import { PostFraming } from "@/components/mh/community/post-framing";
import { Link } from "@tanstack/react-router";
import { memo, useRef, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bell,
  Calendar,
  Crop,
  ClipboardList,
  Crown,
  Gem,
  Heart,
  Images,
  Landmark,
  MessageCircle,
  MessagesSquare,
  ScrollText,
  Shield,
  ShoppingCart,
  Send,
  Users,
} from "lucide-react";
import type { Member, Post } from "@/data/types";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDate, genderMark } from "@/lib/format";
import { cn } from "@/lib/utils";
import { badgeLabel } from "@/lib/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TranslationKey } from "@/i18n/en";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { MediaPreview } from "@/components/mh/media/media-preview";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

export const PostCard = memo(function PostCard({ post }: { post: Post }) {
  const { getMember, reactedIds, lang, refresh, update, t, me } = useStore((store) => ({
    getMember: store.getMember,
    reactedIds: store.state.reacted,
    lang: store.state.lang,
    refresh: store.refresh,
    update: store.update,
    t: store.t,
    me: store.me,
  }));
  const confirm = useConfirmAction();
  const commentRef = useRef<HTMLInputElement>(null);
  const author = getMember(post.authorId);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const reacted = reactedIds.includes(post.id);
  usePostCommentHighlight(post, open, setOpen);
  if (!author) return null;

  const toggleReact = async () => {
    if (!(await confirm())) return;
    const request = reacted
      ? api.delete(`/posts/${post.id}/reactions`)
      : api.post(`/posts/${post.id}/reactions`);
    void request.then(() => refresh());
  };
  const addComment = async () => {
    if (!text.trim() || !me) return;
    if (!(await confirm())) return;
    void api
      .post(`/posts/${post.id}/comments`, { text: text.trim() })
      .then(() => refresh())
      .then(() => setText(""));
  };

  return (
    <article id={`post-${post.id}`} className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <header className="flex items-center gap-3">
        <Avatar member={author} preview />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/members/$id"
              params={{ id: author.id }}
              className="truncate font-semibold hover:text-primary"
            >
              <MemberName member={author} />
            </Link>
            <RoleBadge member={author} />
          </div>
          <div className="text-xs text-muted-foreground">
            @{author.username} · {fmtDate(post.createdAt, lang)} ·{" "}
            {lang === "fr"
              ? (post.categoryTitleFr ?? post.category)
              : (post.categoryTitle ?? post.category)}
          </div>
        </div>
      </header>
      <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed">{post.text}</p>
      {post.mediaType === "video" && (post.mediaUrl || post.image) ? (
        <MediaPreview
          src={post.mediaUrl ?? post.image!}
          type="video"
          alt={post.text.slice(0, 100)}
          className="mt-3 max-h-112 w-full rounded-lg"
        />
      ) : (
        post.image && (
          <MediaPreview
            src={post.image}
            alt={post.text.slice(0, 100)}
            imagePosition={{ x: post.mediaPositionX ?? 50, y: post.mediaPositionY ?? 50 }}
            imageZoom={post.mediaZoom ?? 100}
            className="mt-3 max-h-112 w-full rounded-lg"
            mediaClassName="aspect-video max-h-112 object-cover"
          />
        )
      )}
      <PostFraming post={post} meId={me?.id} />
      <div className="mt-3 flex gap-1 border-t border-border pt-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleReact}
          aria-pressed={reacted}
          className={cn(reacted && "text-primary")}
        >
          <Heart className={cn(reacted && "fill-current")} /> {post.reactions}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)}>
          <MessageCircle /> {t("wall.comments", { n: post.comments.length })}
        </Button>
      </div>
      {open && (
        <div className="mt-2 space-y-3">
          {post.comments.map((c) => {
            const a = getMember(c.authorId);
            return a ? (
              <div id={`comment-${c.id}`} key={c.id} className="flex gap-2">
                <Avatar member={a} size="sm" />
                <div className="min-w-0 rounded-lg bg-muted px-3 py-2 text-sm">
                  <span className="font-semibold">
                    <MemberName member={a} />
                  </span>{" "}
                  <span className="text-foreground/85">{c.text}</span>
                </div>
              </div>
            ) : null;
          })}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addComment();
            }}
          >
            <Input
              ref={commentRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("wall.commentPlaceholder")}
              aria-label={t("wall.commentPlaceholder")}
            />
            <EmojiPicker field={commentRef} value={text} onChange={setText} />
            <Button type="submit" size="icon" aria-label={t("wall.send")}>
              <Send />
            </Button>
          </form>
        </div>
      )}
    </article>
  );
});
