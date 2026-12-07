import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { usePublicDataStore } from "@/lib/store/public/public-data-store";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import type { Post } from "@/data/types";
import { PageHeader } from "@/components/mh/layout/ui";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { useGalleryTaxonomy } from "@/lib/use-gallery-taxonomy";
import { GalleryTaxonomyManager } from "@/components/mh/gallery/taxonomy-manager";
import { closeGalleryTaxonomyManager } from "@/lib/gallery-taxonomy-ui";
import { WallComposer } from "@/components/mh/community/wall-composer";
import { WallPostList } from "@/components/mh/community/wall-post-list";
import { WallCategoryFilters } from "@/components/mh/community/wall-category-filters";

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
        <WallComposer
          me={me}
          text={text}
          setText={setText}
          image={image}
          setImage={setImage}
          imageFile={imageFile}
          setImageFile={setImageFile}
          mediaType={mediaType}
          textRef={textRef}
          fileRef={fileRef}
          category={category}
          setCategory={setCategory}
          categories={taxonomy.categories}
          lang={state.lang}
          t={t}
          onFile={onFile}
          onPublish={() => void publish()}
        />
      )}
      {canModerate && (
        <GalleryTaxonomyManager
          section="agora"
          categories={taxonomy.categories}
          showCollections={false}
          onChanged={() => void taxonomy.reload()}
        />
      )}
      <WallCategoryFilters
        cat={cat}
        categories={taxonomy.categories}
        lang={state.lang}
        t={t}
        onSelect={(selected) => {
          closeGalleryTaxonomyManager();
          navigate({ to: ".", search: { cat: selected } });
        }}
      />{" "}
      <WallPostList
        posts={visiblePosts}
        displayedPosts={displayedPosts}
        visibleCount={visibleCount}
        canModerate={canModerate}
        categories={taxonomy.categories}
        lang={state.lang}
        t={t}
        onCategoryChange={(post, nextCategory) =>
          void api
            .patch(`/posts/${encodeURIComponent(post.id)}/category`, { category: nextCategory })
            .then(() => refresh())
            .catch(() => toast.error(t("error.server")))
        }
        onLoadMore={() => setVisibleCount((count) => count + 15)}
      />
    </div>
  );
}
