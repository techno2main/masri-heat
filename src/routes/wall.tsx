import { EmojiPicker } from "@/components/mh/emoji-picker";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import type { Post, PostCategory } from "@/data/types";
import { Avatar, PageHeader, PostCard } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/confirmation-context";

const CATS: PostCategory[] = ["discussion", "fanart", "live", "ai"];

export const Route = createFileRoute("/wall")({
  validateSearch: (s: Record<string, unknown>) => ({
    ...(typeof s["cat"] === "string" ? { cat: s["cat"] } : {}),
    ...(typeof s["unavailable"] === "string" ? { unavailable: s["unavailable"] } : {}),
    ...(typeof s["post"] === "string" ? { post: s["post"] } : {}),
  }),
  head: () =>
    pageHead(
      "Community Wall",
      "Share posts, fan art and LIVE moments with the MASRI HEAT community.",
    ),
  component: Wall,
});

function Wall() {
  const { t, state, refresh, me } = useStore();
  const confirm = useConfirmAction();
  const search = Route.useSearch();
  const { hash } = useLocation();
  const cat = search.cat ?? "all";
  const navigate = Route.useNavigate();
  const [text, setText] = useState("");
  const [category, setCategory] = useState<PostCategory>("discussion");
  const [image, setImage] = useState<string | null>(null);
  const [focusedPost, setFocusedPost] = useState<Post | null>(null);
  const [targetUnavailable, setTargetUnavailable] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const posts = cat === "all" ? state.posts : state.posts.filter((p) => p.category === cat);
  useEffect(() => {
    if (!search.post || state.posts.some((post) => post.id === search.post)) {
      setFocusedPost(null);
      setTargetUnavailable(false);
      return;
    }
    let active = true;
    void api
      .get<Post>(`/posts/${encodeURIComponent(search.post)}`)
      .then((post) => {
        if (active) {
          setFocusedPost(post);
          setTargetUnavailable(false);
        }
      })
      .catch(() => {
        if (active) setTargetUnavailable(true);
      });
    return () => {
      active = false;
    };
  }, [search.post, state.posts]);
  useEffect(() => {
    if (!hash || state.posts.length === 0) return;
    const target = document.getElementById(hash);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!target) return;
    target.classList.add("ring-2", "ring-primary", "shadow-[0_0_30px_hsl(var(--primary)/0.28)]");
    const timer = window.setTimeout(
      () =>
        target.classList.remove(
          "ring-2",
          "ring-primary",
          "shadow-[0_0_30px_hsl(var(--primary)/0.28)]",
        ),
      3500,
    );
    return () => window.clearTimeout(timer);
  }, [hash, state.posts]);

  const visiblePosts =
    focusedPost && !posts.some((post) => post.id === focusedPost.id)
      ? [...posts, focusedPost].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : posts;

  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 1_500_000) {
      toast.error(t("wall.imageTooLarge"));
      return;
    }
    const r = new FileReader();
    r.onload = () => setImage(String(r.result));
    r.readAsDataURL(f);
  };
  const publish = async () => {
    if (!me || !text.trim()) return;
    if (!(await confirm())) return;
    try {
      let mediaId: string | null = null;
      if (image) {
        const blob = await fetch(image).then((response) => response.blob());
        const file = new File([blob], "community-image.jpg", { type: blob.type || "image/jpeg" });
        const form = new FormData();
        form.append("file", file);
        mediaId = (await api.form<{ id: string }>("/media", form)).id;
      }
      await api.post("/posts", { text: text.trim(), category, mediaId });
      await refresh();
      setText("");
      setImage(null);
      toast.success(t("wall.posted"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("wall.title")} subtitle={t("wall.subtitle")} />
      {(search.unavailable === "1" || targetUnavailable) && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/40 bg-primary/10 p-4 text-sm"
        >
          {t("wall.unavailable")}
        </p>
      )}
      {me && (
        <div className="mb-6 rounded-xl border border-primary/30 bg-card p-4">
          <div className="flex gap-3">
            <Avatar member={me} />
            <Textarea
              ref={textRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("wall.placeholder")}
              aria-label={t("wall.placeholder")}
              className="min-h-20 resize-none"
            />
          </div>
          {image && (
            <div className="relative mt-3">
              <img src={image} alt="" className="max-h-64 w-full rounded-lg object-cover" />
              <Button
                size="icon"
                variant="secondary"
                className="absolute right-2 top-2"
                onClick={() => setImage(null)}
                aria-label={t("wall.removeImage")}
              >
                <X />
              </Button>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <ImagePlus /> {t("wall.addImage")}
            </Button>
            <EmojiPicker field={textRef} value={text} onChange={setText} />
            <Select value={category} onValueChange={(v) => setCategory(v as PostCategory)}>
              <SelectTrigger className="h-8 w-40" aria-label={t("wall.category")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {t(`wall.filter.${c}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex-1" />
            <Button onClick={publish} disabled={!text.trim()} className="bg-gold">
              {t("wall.publish")}
            </Button>
          </div>
        </div>
      )}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {(["all", ...CATS] as const).map((c) => (
          <button
            key={c}
            onClick={() => navigate({ to: ".", search: { cat: c } })}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-sm transition-colors",
              cat === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`wall.filter.${c}`)}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {visiblePosts.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">{t("wall.empty")}</p>
        ) : (
          visiblePosts.map((p) => <PostCard key={p.id} post={p} />)
        )}
      </div>
    </div>
  );
}
