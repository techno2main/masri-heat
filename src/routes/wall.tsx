import { NativeInput, NativeSelect } from "@/components/ui/native-fields";
import { EmojiPicker } from "@/components/mh/community/emoji-picker";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Video, X } from "lucide-react";
import { toast } from "sonner";
import { usePublicDataStore } from "@/lib/store/public/public-data-store";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import type { Post } from "@/data/types";
import { Avatar, PageHeader, PostCard } from "@/components/mh/layout/ui";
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
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { GalleryTaxonomyManager } from "@/components/mh/gallery/taxonomy-manager";
import { closeGalleryTaxonomyManager } from "@/lib/gallery-taxonomy-ui";

export const Route = createFileRoute("/wall")({
  validateSearch: (s: Record<string, unknown>) => ({
    ...(typeof s["cat"] === "string" ? { cat: s["cat"] } : {}),
    ...(typeof s["unavailable"] === "string" ? { unavailable: s["unavailable"] } : {}),
    ...(typeof s["post"] === "string" ? { post: s["post"] } : {}),
  }),
  head: () =>
    pageHead("The Agora", "Share posts, fan art and LIVE moments with the MASRI HEAT community."),
  component: Wall,
});

function Wall() {
  const { t, state, refresh, me } = usePublicDataStore((store) => ({
    t: store.t,
    refresh: store.refresh,
    me: store.me,
    state: { posts: store.state.posts, lang: store.lang },
  }));
  const taxonomy = useGalleryTaxonomy("agora");
  const confirm = useConfirmAction();
  const search = Route.useSearch();
  const cat = search.cat ?? "all";
  const navigate = Route.useNavigate();
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [focusedPost, setFocusedPost] = useState<Post | null>(null);
  const [targetUnavailable, setTargetUnavailable] = useState(false);
  const [visibleCount, setVisibleCount] = useState(15);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const posts = cat === "all" ? state.posts : state.posts.filter((p) => p.category === cat);
  useEffect(() => setVisibleCount(15), [cat]);
  const canModerate = me?.role === "admin" || me?.role === "ellene";
  useEffect(() => {
    if (!taxonomy.categories.some((item) => item.slug === category))
      setCategory(taxonomy.categories[0]?.slug ?? "");
  }, [taxonomy.categories, category]);
  useEffect(() => {
    if (!image?.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(image);
  }, [image]);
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
  const visiblePosts =
    focusedPost && !posts.some((post) => post.id === focusedPost.id)
      ? [...posts, focusedPost].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : posts;
  useEffect(() => {
    if (!search.post) return;
    const targetIndex = posts.findIndex((post) => post.id === search.post);
    if (targetIndex >= 0) setVisibleCount((count) => Math.max(count, targetIndex + 1));
  }, [posts, search.post]);
  const displayedPosts = visiblePosts.slice(0, visibleCount);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    const isVideo = f.type === "video/mp4" || f.type === "video/webm";
    const isImage = ["image/jpeg", "image/png", "image/webp"].includes(f.type);
    if (!isVideo && !isImage) {
      toast.error(t("creation.unsupportedMedia"));
      return;
    }
    if (f.size > (isVideo ? 35 : 10) * 1024 * 1024) {
      toast.error(t(isVideo ? "creation.videoTooLarge" : "wall.imageTooLarge"));
      return;
    }
    setImageFile(f);
    setMediaType(isVideo ? "video" : "image");
    setImage(URL.createObjectURL(f));
  };
  const publish = async () => {
    if (!me || !text.trim()) return;
    if (!(await confirm())) return;
    try {
      let mediaId: string | null = null;
      if (imageFile) {
        const form = new FormData();
        form.append("file", imageFile, imageFile.name);
        mediaId = (await api.form<{ id: string }>("/media", form)).id;
      }
      await api.post("/posts", { text: text.trim(), category, mediaId });
      await refresh();
      setText("");
      setImage(null);
      setImageFile(null);
      toast.success(t("wall.posted"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };

  return (
    <div className="w-full">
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
              {mediaType === "video" ? (
                <video
                  src={image}
                  controls
                  controlsList="nodownload"
                  playsInline
                  className="max-h-64 w-full rounded-lg"
                />
              ) : (
                <img src={image} alt="" className="max-h-64 w-full rounded-lg object-cover" />
              )}
              <Button
                size="icon"
                variant="secondary"
                className="absolute right-2 top-2"
                onClick={() => {
                  setImage(null);
                  setImageFile(null);
                }}
                aria-label={t("creation.removeMedia")}
              >
                <X />
              </Button>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <NativeInput
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.mp4,.webm"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              {mediaType === "video" ? <Video /> : <ImagePlus />} {t("wall.addMedia")}
            </Button>
            <EmojiPicker field={textRef} value={text} onChange={setText} />
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-8 w-40" aria-label={t("wall.category")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {taxonomy.categories.map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>
                    {state.lang === "fr" ? c.titleFr : c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex-1" />
            <Button onClick={publish} disabled={!text.trim() || !category} className="bg-gold">
              {t("wall.publish")}
            </Button>
          </div>
        </div>
      )}
      {canModerate && (
        <GalleryTaxonomyManager
          section="agora"
          categories={taxonomy.categories}
          showCollections={false}
          onChanged={() => void taxonomy.reload()}
        />
      )}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {(["all", ...taxonomy.categories.map((category) => category.slug)] as const).map((c) => (
          <button
            key={c}
            onClick={() => {
              closeGalleryTaxonomyManager();
              navigate({ to: ".", search: { cat: c } });
            }}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-sm transition-colors",
              cat === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {c === "all"
              ? t("common.all")
              : (taxonomy.categories.find((category) => category.slug === c)?.[
                  state.lang === "fr" ? "titleFr" : "title"
                ] ?? c)}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {visiblePosts.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">{t("wall.empty")}</p>
        ) : (
          displayedPosts.map((p) => (
            <div key={p.id}>
              <PostCard post={p} />
              {canModerate && (
                <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  {t("gallery.changeCategory")}
                  <NativeSelect
                    className="h-8 rounded border border-input bg-background px-2 text-foreground"
                    value={p.category}
                    onChange={(event) =>
                      void api
                        .patch(`/posts/${encodeURIComponent(p.id)}/category`, {
                          category: event.target.value,
                        })
                        .then(() => refresh())
                        .catch(() => toast.error(t("error.server")))
                    }
                  >
                    {taxonomy.categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {state.lang === "fr" ? c.titleFr : c.title}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              )}
            </div>
          ))
        )}
      </div>
      {visibleCount < visiblePosts.length && (
        <div className="mt-5 text-center">
          <Button variant="outline" onClick={() => setVisibleCount((count) => count + 15)}>
            {t("common.loadMore")}
          </Button>
        </div>
      )}
    </div>
  );
}
