import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { TranslationKey } from "@/i18n/en";
import type { ModerationFilterDraft } from "@/components/mh/admin/management/moderation-filters";
import type { ModerationPost } from "@/components/mh/admin/management/moderation-post";
import type { ModerationComment } from "@/components/mh/admin/management/moderation-comment";
import { scrollToAndHighlight } from "@/lib/use-hash-highlight";
import { api, apiErrorText } from "@/lib/api/client";

export function useModerationData({
  kind,
  page,
  filters,
  focusId,
  reload,
  t,
}: {
  kind: "posts" | "comments";
  page: number;
  filters: ModerationFilterDraft;
  focusId: string;
  reload: number;
  t: (key: TranslationKey) => string;
}) {
  const [posts, setPosts] = useState<ModerationPost[]>([]);
  const [comments, setComments] = useState<ModerationComment[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  useEffect(() => {
    const query = new URLSearchParams({
      page: String(page),
      per_page: "10",
      status: filters.status,
    });
    if (focusId) query.set("id", focusId);
    if (filters.q.trim()) query.set("q", filters.q.trim());
    if (filters.from) query.set("from", filters.from);
    if (filters.to) query.set("to", filters.to);
    const load = async () => {
      try {
        if (kind === "posts") {
          if (filters.category) query.set("category", filters.category);
          const result = await api.getPage<ModerationPost>(`/admin/moderation/posts?${query}`);
          setPosts(result.data);
          setTotalPages(Math.max(1, Number(result.meta?.["totalPages"] ?? 1)));
        } else {
          query.set("module", "wall");
          if (filters.author.trim()) query.set("author", filters.author.trim());
          if (filters.post.trim()) query.set("post", filters.post.trim());
          const result = await api.getPage<ModerationComment>(
            `/admin/moderation/comments?${query}`,
          );
          setComments(result.data);
          setTotalPages(Math.max(1, Number(result.meta?.["totalPages"] ?? 1)));
        }
      } catch (error) {
        toast.error(apiErrorText(t, error));
      }
    };
    void load();
  }, [filters, focusId, kind, page, reload, t]);
  useEffect(() => {
    if (!focusId) return undefined;
    const target = document.getElementById(`admin-moderation-${focusId}`);
    return target ? scrollToAndHighlight(target) : undefined;
  }, [comments, focusId, kind, posts]);
  return { posts, comments, totalPages };
}
