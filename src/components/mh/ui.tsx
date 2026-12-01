import { EmojiPicker } from "@/components/mh/emoji-picker";
import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bell,
  Calendar,
  Clapperboard,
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
import { api } from "@/lib/api/client";
import { fmtDate, genderMark } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TranslationKey } from "@/i18n/en";
import { useConfirmAction } from "@/components/mh/confirmation-context";

/** Member name as displayed across the app: gender marker + uppercase name. */
export function MemberName({ member }: { member: Pick<Member, "displayName" | "gender"> }) {
  return (
    <>
      {genderMark(member)}
      <span className="uppercase">{member.displayName}</span>
    </>
  );
}

export function Avatar({
  member,
  size = "md",
}: {
  member: Pick<Member, "displayName" | "hue" | "official" | "avatar">;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  // Display names may carry LIVE-style emoji decorations: keep letters and digits for initials.
  const words = member.displayName
    .replace(/[^\p{L}\p{N}\s_-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0] ?? "");
  const initials = (words.join("").slice(0, 2) || member.displayName.slice(0, 1)).toUpperCase();
  const dim = {
    sm: "size-9 text-xs",
    md: "size-11 text-sm",
    lg: "size-16 text-lg",
    xl: "size-24 text-2xl",
  }[size];
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold ring-1 ring-primary/40",
        dim,
        member.official && "ring-2 ring-primary",
      )}
      style={{
        background: `oklch(0.3 0.08 ${member.hue})`,
        color: `oklch(0.92 0.08 ${member.hue})`,
      }}
    >
      {member.avatar ? (
        <img src={member.avatar} alt="" className="size-full rounded-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  image,
  children,
}: {
  title: string;
  subtitle?: string;
  image?: string;
  children?: ReactNode;
}) {
  const { pathname } = useLocation();
  const HeaderIcon =
    pathname === "/"
      ? Landmark
      : pathname === "/wall"
        ? MessagesSquare
        : pathname.startsWith("/newsletters")
          ? ScrollText
          : pathname === "/membership"
            ? Gem
            : pathname.startsWith("/members")
              ? Users
              : pathname === "/events"
                ? Calendar
                : pathname === "/gallery"
                  ? Images
                  : pathname === "/shop"
                    ? ShoppingCart
                    : pathname === "/oracle"
                      ? ClipboardList
                      : pathname === "/notifications"
                        ? Bell
                        : pathname === "/ellene"
                          ? Crown
                          : pathname === "/sanctuary"
                            ? Clapperboard
                            : pathname.startsWith("/admin")
                              ? Shield
                              : null;
  if (image) {
    return (
      <section className="relative mb-8 overflow-hidden rounded-xl gold-frame">
        <img src={image} alt="" className="h-48 w-full object-cover sm:h-60" fetchPriority="high" />
        <div className="absolute inset-0 bg-veil" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
          <h1 className="flex items-center gap-3 text-3xl font-bold text-gold sm:text-4xl">
            {HeaderIcon && (
              <HeaderIcon aria-hidden="true" className="size-7 shrink-0 text-primary sm:size-8" />
            )}
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 max-w-2xl text-sm text-foreground/80 sm:text-base">{subtitle}</p>
          )}
          {children}
        </div>
      </section>
    );
  }
  return (
    <div className="mb-6">
      <h1 className="flex items-center gap-3 text-3xl font-bold text-gold">
        {HeaderIcon && <HeaderIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />}
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="flex min-w-0 items-center gap-3 text-lg font-semibold text-primary">
        <span className="h-px w-6 bg-primary/60" />
        {children}
      </h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function RoleBadge({ member }: { member: Member }) {
  const { t } = useStore();
  if (member.role === "member") return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        member.role === "ellene"
          ? "bg-gold text-primary-foreground"
          : "border border-primary/50 text-primary",
      )}
    >
      {member.role === "ellene" && <BadgeCheck className="size-3" />}
      {t(`role.${member.role}`)}
    </span>
  );
}

export function BadgeChip({ id }: { id: string }) {
  const { t } = useStore();
  return (
    <span className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-xs text-accent">
      {t(`badge.${id}` as TranslationKey)}
    </span>
  );
}

export function PostCard({ post }: { post: Post }) {
  const { getMember, state, refresh, t, me } = useStore();
  const confirm = useConfirmAction();
  const { hash } = useLocation();
  const author = getMember(post.authorId);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const commentRef = useRef<HTMLInputElement>(null);
  const reacted = state.reacted.includes(post.id);
  useEffect(() => {
    if (
      hash.startsWith("comment-") &&
      post.comments.some((comment) => `comment-${comment.id}` === hash)
    ) {
      setOpen(true);
    }
  }, [hash, post.comments]);
  useEffect(() => {
    if (!hash.startsWith("comment-") || !open) return;
    const target = document.getElementById(hash);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!target) return;
    target.classList.add("ring-2", "ring-primary", "rounded-lg");
    const timer = window.setTimeout(
      () => target.classList.remove("ring-2", "ring-primary", "rounded-lg"),
      3500,
    );
    return () => window.clearTimeout(timer);
  }, [hash, open]);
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
        <Link to="/members/$id" params={{ id: author.id }}>
          <Avatar member={author} />
        </Link>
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
            @{author.username} · {fmtDate(post.createdAt, state.lang)} ·{" "}
            {state.lang === "fr"
              ? (post.categoryTitleFr ?? post.category)
              : (post.categoryTitle ?? post.category)}
          </div>
        </div>
      </header>
      <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed">{post.text}</p>
      {post.mediaType === "video" && post.mediaUrl ? (
        <video
          src={post.mediaUrl}
          controls
          controlsList="nodownload"
          playsInline
          preload="metadata"
          className="mt-3 max-h-112 w-full rounded-lg"
        />
      ) : (
        post.image && (
          <img
            src={post.image}
            alt=""
            loading="lazy"
            className="mt-3 max-h-112 w-full rounded-lg object-cover"
          />
        )
      )}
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
}
