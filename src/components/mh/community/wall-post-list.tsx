import type { Post, GalleryCategory } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { PostCard } from "@/components/mh/community/post-card";
import { NativeSelect } from "@/components/ui/native-fields";
import { Button } from "@/components/ui/button";

export function WallPostList({
  posts,
  displayedPosts,
  visibleCount,
  canModerate,
  categories,
  lang,
  t,
  onCategoryChange,
  onLoadMore,
}: {
  posts: Post[];
  displayedPosts: Post[];
  visibleCount: number;
  canModerate: boolean;
  categories: GalleryCategory[];
  lang: string;
  t: StoreContextValue["t"];
  onCategoryChange: (post: Post, category: string) => void;
  onLoadMore: () => void;
}) {
  return (
    <>
      <div className="space-y-4">
        {posts.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">{t("wall.empty")}</p>
        ) : (
          displayedPosts.map((post) => (
            <div key={post.id}>
              <PostCard post={post} />
              {canModerate && (
                <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  {t("gallery.changeCategory")}
                  <NativeSelect
                    className="h-8 rounded border border-input bg-background px-2 text-foreground"
                    value={post.category}
                    onChange={(event) => onCategoryChange(post, event.target.value)}
                  >
                    {categories.map((item) => (
                      <option key={item.slug} value={item.slug}>
                        {lang === "fr" ? item.titleFr : item.title}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              )}
            </div>
          ))
        )}
      </div>
      {visibleCount < posts.length && (
        <div className="mt-5 text-center">
          <Button variant="outline" onClick={onLoadMore}>
            {t("common.loadMore")}
          </Button>
        </div>
      )}
    </>
  );
}
