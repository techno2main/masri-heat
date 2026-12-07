import { useState } from "react";
import { toast } from "sonner";
import { api, apiErrorText } from "@/lib/api/client";
import { TranslationKey } from "@/i18n/en";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { Button } from "@/components/ui/button";
import { ModerationFilters } from "@/components/mh/admin/management/moderation-filters";
import { ModerationPostList } from "@/components/mh/admin/management/moderation-post-list";
import { ModerationCommentList } from "@/components/mh/admin/management/moderation-comment-list";
import { ModerationActions } from "@/components/mh/admin/management/moderation-actions";
import { ModerationHistory } from "@/components/mh/admin/management/moderation-history";
import { ModerationKindSwitcher } from "@/components/mh/admin/management/moderation-kind-switcher";
import { ModerationPagination } from "@/components/mh/admin/management/moderation-pagination";
import { useModerationHistory } from "@/components/mh/admin/hooks/use-moderation-history";
import { useModerationData } from "@/components/mh/admin/hooks/use-moderation-data";

export function ModerationPanel({
  t,
  lang,
  onChanged,
  focusId,
  focusKind,
  pendingOnly,
}: {
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  lang: string;
  onChanged: () => void;
  focusId: string;
  focusKind: string;
  pendingOnly: boolean;
}) {
  const confirm = useConfirmAction();
  const [kind, setKind] = useState<"posts" | "comments">(
    focusKind === "comment" ? "comments" : "posts",
  );
  const [page, setPage] = useState(1);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reload, setReload] = useState(0);
  const moderationHistory = useModerationHistory(t);
  const initialFilters = {
    status: pendingOnly ? "pending" : "all",
    category: "",
    q: "",
    author: "",
    post: "",
    from: "",
    to: "",
  };
  const [draft, setDraft] = useState(initialFilters);
  const [filters, setFilters] = useState(initialFilters);
  const { posts, comments, totalPages } = useModerationData({
    kind,
    page,
    filters,
    focusId,
    reload,
    t,
  });

  const submitModeration = async (
    entity: "posts" | "comments",
    id: string,
    action: "hide" | "restore" | "remove",
  ) => {
    const reason = reasons[id]?.trim() ?? "";
    if (!reason) return;
    if (!(await confirm({ destructive: action === "remove" }))) return;
    try {
      await api.post(`/admin/${entity}/${id}/moderate`, { action, reason });
      toast.success(t("admin.saved"));
      setReasons((current) => ({ ...current, [id]: "" }));
      moderationHistory.invalidate(entity, id);
      setReload((current) => current + 1);
      onChanged();
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };

  const statusLabel = (status: string) => {
    const keys: Record<string, TranslationKey> = {
      pending: "admin.moderationPending",
      published: "admin.moderationPublished",
      hidden: "admin.moderationHidden",
      removed: "admin.moderationRemoved",
    };
    return keys[status] ? t(keys[status]) : status;
  };
  return (
    <div className="space-y-5">
      <ModerationKindSwitcher
        kind={kind}
        t={t}
        onChange={(value) => {
          setKind(value);
          setPage(1);
        }}
      />
      <ModerationFilters
        kind={kind}
        draft={draft}
        t={t}
        onDraftChange={setDraft}
        onApply={() => {
          setPage(1);
          setFilters({ ...draft });
        }}
      />

      {kind === "posts" ? (
        <ModerationPostList
          posts={posts}
          lang={lang}
          focusId={focusId}
          t={t}
          statusLabel={statusLabel}
          history={(id) => (
            <ModerationHistory
              entries={moderationHistory.history[`posts:${id}`] ?? []}
              isOpen={moderationHistory.open[`posts:${id}`] ?? false}
              loading={moderationHistory.loading[`posts:${id}`] ?? false}
              lang={lang}
              t={t}
              statusLabel={statusLabel}
            />
          )}
          onToggleHistory={(id) => void moderationHistory.toggle("posts", id)}
          reason={(id, status) => (
            <ModerationActions
              id={id}
              status={status}
              reason={reasons[id] ?? ""}
              t={t}
              onReasonChange={(value) => setReasons((current) => ({ ...current, [id]: value }))}
              onAction={(action) => void submitModeration("posts", id, action)}
            />
          )}
        />
      ) : (
        <ModerationCommentList
          comments={comments}
          lang={lang}
          focusId={focusId}
          t={t}
          statusLabel={statusLabel}
          history={(id) => (
            <ModerationHistory
              entries={moderationHistory.history[`comments:${id}`] ?? []}
              isOpen={moderationHistory.open[`comments:${id}`] ?? false}
              loading={moderationHistory.loading[`comments:${id}`] ?? false}
              lang={lang}
              t={t}
              statusLabel={statusLabel}
            />
          )}
          onToggleHistory={(id) => void moderationHistory.toggle("comments", id)}
          reason={(id, status) => (
            <ModerationActions
              id={id}
              status={status}
              reason={reasons[id] ?? ""}
              t={t}
              onReasonChange={(value) => setReasons((current) => ({ ...current, [id]: value }))}
              onAction={(action) => void submitModeration("comments", id, action)}
            />
          )}
        />
      )}
      <ModerationPagination
        page={page}
        totalPages={totalPages}
        empty={(kind === "posts" ? posts.length : comments.length) === 0}
        t={t}
        onPageChange={setPage}
      />
    </div>
  );
}
