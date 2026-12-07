import type { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type ModerationFilterDraft = {
  status: string;
  category: string;
  q: string;
  author: string;
  post: string;
  from: string;
  to: string;
};

export function ModerationFilters({
  kind,
  draft,
  t,
  onDraftChange,
  onApply,
}: {
  kind: "posts" | "comments";
  draft: ModerationFilterDraft;
  t: (key: TranslationKey) => string;
  onDraftChange: (draft: ModerationFilterDraft) => void;
  onApply: () => void;
}) {
  const set = (key: keyof ModerationFilterDraft, value: string) =>
    onDraftChange({ ...draft, [key]: value });
  return (
    <form
      className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <Label className="space-y-1">
        <span>{t("admin.moderationStatus")}</span>
        <Select value={draft.status} onValueChange={(value) => set("status", value)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("admin.moderationAll")}</SelectItem>
            <SelectItem value="pending">{t("admin.moderationPending")}</SelectItem>
            <SelectItem value="published">{t("admin.moderationPublished")}</SelectItem>
            <SelectItem value="hidden">{t("admin.moderationHidden")}</SelectItem>
            <SelectItem value="removed">{t("admin.moderationRemoved")}</SelectItem>
          </SelectContent>
        </Select>
      </Label>
      {kind === "posts" ? (
        <Label className="space-y-1">
          <span>{t("admin.moderationCategory")}</span>
          <Select
            value={draft.category || "all"}
            onValueChange={(value) => set("category", value === "all" ? "" : value)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("admin.moderationAll")}</SelectItem>
              {(["discussion", "fanart", "live", "ai"] as const).map((category) => (
                <SelectItem key={category} value={category}>
                  {t(`wall.filter.${category}` as TranslationKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Label>
      ) : (
        <>
          <Label className="space-y-1">
            <span>{t("admin.moderationAuthor")}</span>
            <Input
              value={draft.author}
              maxLength={100}
              onChange={(event) => set("author", event.target.value)}
            />
          </Label>
          <Label className="space-y-1">
            <span>{t("admin.moderationPostContext")}</span>
            <Input
              value={draft.post}
              maxLength={32}
              onChange={(event) => set("post", event.target.value)}
            />
          </Label>
        </>
      )}
      <Label className="space-y-1 sm:col-span-2">
        <span>{t("admin.moderationSearch")}</span>
        <Input value={draft.q} maxLength={100} onChange={(event) => set("q", event.target.value)} />
      </Label>
      <Label className="space-y-1">
        <span>{t("admin.moderationFrom")}</span>
        <Input
          type="date"
          value={draft.from}
          onChange={(event) => set("from", event.target.value)}
        />
      </Label>
      <Label className="space-y-1">
        <span>{t("admin.moderationTo")}</span>
        <Input type="date" value={draft.to} onChange={(event) => set("to", event.target.value)} />
      </Label>
      <div className="flex items-end">
        <Button type="submit">{t("admin.applyFilters")}</Button>
      </div>
    </form>
  );
}
