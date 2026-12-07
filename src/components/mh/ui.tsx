import { EmojiPicker } from "@/components/mh/emoji-picker";
import { Link, useLocation } from "@tanstack/react-router";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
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
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { MediaPreview } from "@/components/mh/media-preview";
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
  preview = true,
}: {
  member: Pick<Member, "displayName" | "hue" | "official" | "avatar">;
  size?: "sm" | "md" | "lg" | "xl";
  preview?: boolean;
}) {
  const t = useStore((store) => store.t);
  const [previewOpen, setPreviewOpen] = useState(false);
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
    <>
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
          <>
            <img
              src={member.avatar}
              alt=""
              draggable={false}
              className="size-full rounded-full object-cover"
            />
            {preview && (
              <MediaPreview
                src={member.avatar}
                alt={member.displayName}
                triggerOnly
                hideIcon
                stopClickPropagation
                className="absolute inset-0 size-full rounded-full bg-transparent"
              />
            )}
          </>
        ) : (
          <>
            {initials}
            {preview && (
              <button
                type="button"
                className="absolute inset-0 z-10 rounded-full bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`${t("media.openFull")}: ${member.displayName}`}
                title={`${t("media.openFull")}: ${member.displayName}`}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setPreviewOpen(true);
                }}
              />
            )}
          </>
        )}
      </span>
      {preview && !member.avatar && previewOpen && (
        <Dialog open onOpenChange={setPreviewOpen}>
          <DialogContent className="w-fit max-w-[calc(100vw-2rem)] border-border bg-background/95 p-5">
            <DialogTitle className="sr-only">{member.displayName}</DialogTitle>
            <div
              className="flex size-44 max-h-[60dvh] max-w-[60dvh] items-center justify-center rounded-full font-display text-6xl font-bold ring-2 ring-primary/50"
              style={{
                background: `oklch(0.3 0.08 ${member.hue})`,
                color: `oklch(0.92 0.08 ${member.hue})`,
              }}
              aria-hidden="true"
            >
              {initials}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

export function PageHeader({
  title,
  subtitle,
  image,
  children,
  onTitleClick,
}: {
  title: string;
  subtitle?: string;
  image?: string;
  children?: ReactNode;
  onTitleClick?: () => void;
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
            {onTitleClick ? (
              <button
                type="button"
                className="cursor-pointer text-left transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                onClick={onTitleClick}
              >
                {title}
              </button>
            ) : (
              title
            )}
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
        {onTitleClick ? (
          <button
            type="button"
            className="cursor-pointer text-left transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onTitleClick}
          >
            {title}
          </button>
        ) : (
          title
        )}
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

export function RoleBadge({
  member,
  showMemberRole = false,
}: {
  member: Member;
  showMemberRole?: boolean;
}) {
  const { t, lang, badgeCatalog } = useStore((store) => ({
    t: store.t,
    lang: store.state.lang,
    badgeCatalog: store.state.badgeCatalog,
  }));
  const badgeRole =
    member.role === "admin" || member.role === "ellene"
      ? member.role
      : member.role === "premium" || member.premiumSubscription || member.premiumOverride
        ? "premium"
        : "member";
  const architectIsActive = badgeCatalog.some(
    (badge) => badge.code === "architect" && badge.active,
  );
  if (badgeRole === "member" && !showMemberRole) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        badgeRole === "ellene"
          ? "bg-gold text-primary-foreground"
          : badgeRole === "admin"
            ? "border border-sky-500/60 text-sky-300"
            : badgeRole === "premium"
              ? "border border-primary/50 text-primary"
              : "border border-border text-muted-foreground",
      )}
    >
      {badgeRole === "ellene" && <BadgeCheck className="size-3" />}
      {badgeRole === "admin" &&
      member.username.toLowerCase() === "tys8njackson" &&
      architectIsActive
        ? badgeLabel("architect", lang, badgeCatalog, t)
        : t(`role.${badgeRole}`)}
    </span>
  );
}

export function BadgeChip({ id }: { id: string }) {
  const { t, lang, badgeCatalog } = useStore((store) => ({
    t: store.t,
    lang: store.state.lang,
    badgeCatalog: store.state.badgeCatalog,
  }));
  const badge = badgeCatalog.find((item) => item.code === id);
  if (badge && !badge.active) return null;
  return (
    <span className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-xs text-accent">
      {badgeLabel(id, lang, badgeCatalog, t)}
    </span>
  );
}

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
  const { hash } = useLocation();
  const author = getMember(post.authorId);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [framingOpen, setFramingOpen] = useState(false);
  const [framingX, setFramingX] = useState(post.mediaPositionX ?? 50);
  const [framingY, setFramingY] = useState(post.mediaPositionY ?? 50);
  const [framingZoom, setFramingZoom] = useState(post.mediaZoom ?? 100);
  const [savingFraming, setSavingFraming] = useState(false);
  const commentRef = useRef<HTMLInputElement>(null);
  const framingPreviewRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(
    null,
  );
  const reacted = reactedIds.includes(post.id);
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
  const saveFraming = async () => {
    setSavingFraming(true);
    try {
      const saved = await api.patch<{ x: number; y: number; zoom: number }>(
        `/posts/${encodeURIComponent(post.id)}/framing`,
        {
          x: framingX,
          y: framingY,
          zoom: framingZoom,
        },
      );
      update((current) => ({
        ...current,
        posts: current.posts.map((item) =>
          item.id === post.id
            ? {
                ...item,
                mediaPositionX: saved.x,
                mediaPositionY: saved.y,
                mediaZoom: saved.zoom,
              }
            : item,
        ),
      }));
      setFramingOpen(false);
      toast.success(t("wall.framingSaved"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSavingFraming(false);
    }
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
      {post.image && post.mediaType !== "video" && me?.id === post.authorId && (
        <>
          <Button
            variant="ghost"
            size="sm"
            className="mt-1"
            onClick={() => {
              setFramingX(post.mediaPositionX ?? 50);
              setFramingY(post.mediaPositionY ?? 50);
              setFramingZoom(post.mediaZoom ?? 100);
              setFramingOpen(true);
            }}
          >
            <Crop className="size-4" /> {t("wall.adjustFraming")}
          </Button>
          <Dialog open={framingOpen} onOpenChange={setFramingOpen}>
            <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{t("wall.adjustFraming")}</DialogTitle>
                <DialogDescription>{t("wall.framingDescription")}</DialogDescription>
              </DialogHeader>
              <div
                ref={framingPreviewRef}
                className="aspect-video touch-none cursor-grab overflow-hidden rounded-lg bg-black active:cursor-grabbing"
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  dragStart.current = {
                    pointerX: event.clientX,
                    pointerY: event.clientY,
                    x: framingX,
                    y: framingY,
                  };
                }}
                onPointerMove={(event) => {
                  const start = dragStart.current;
                  const bounds = framingPreviewRef.current?.getBoundingClientRect();
                  if (!start || !bounds) return;
                  setFramingX(
                    Math.max(
                      0,
                      Math.min(
                        100,
                        start.x - ((event.clientX - start.pointerX) / bounds.width) * 100,
                      ),
                    ),
                  );
                  setFramingY(
                    Math.max(
                      0,
                      Math.min(
                        100,
                        start.y - ((event.clientY - start.pointerY) / bounds.height) * 100,
                      ),
                    ),
                  );
                }}
                onPointerUp={() => {
                  dragStart.current = null;
                }}
                onPointerCancel={() => {
                  dragStart.current = null;
                }}
              >
                <img
                  src={post.image}
                  alt=""
                  draggable={false}
                  className="pointer-events-none h-full w-full"
                  style={{
                    objectPosition: `${framingX}% ${framingY}%`,
                    objectFit: framingZoom < 100 ? "contain" : "cover",
                    transform: `scale(${framingZoom / 100})`,
                    transformOrigin: `${framingX}% ${framingY}%`,
                  }}
                />
              </div>
              <p className="-mt-2 text-xs text-muted-foreground">{t("wall.framingDragHint")}</p>
              <div className="space-y-4">
                <label className="block space-y-2 text-sm">
                  <span>{t("wall.framingHorizontal")}</span>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={[framingX]}
                    onValueChange={(v) => setFramingX(v[0] ?? 50)}
                    aria-label={t("wall.framingHorizontal")}
                  />
                </label>
                <label className="block space-y-2 text-sm">
                  <span>{t("wall.framingVertical")}</span>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={[framingY]}
                    onValueChange={(v) => setFramingY(v[0] ?? 50)}
                    aria-label={t("wall.framingVertical")}
                  />
                </label>
                <label className="block space-y-2 text-sm">
                  <span>{t("wall.framingZoom", { n: framingZoom })}</span>
                  <Slider
                    min={50}
                    max={200}
                    step={1}
                    value={[framingZoom]}
                    onValueChange={(v) => setFramingZoom(v[0] ?? 100)}
                    aria-label={t("wall.framingZoom", { n: framingZoom })}
                  />
                </label>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setFramingOpen(false)}
                  disabled={savingFraming}
                >
                  {t("common.cancel")}
                </Button>
                <Button onClick={() => void saveFraming()} disabled={savingFraming}>
                  {t("common.save")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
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
});
