import type { FormEvent } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { PremiumItem } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { NativeInput, NativeSelect, NativeTextarea } from "@/components/ui/native-fields";
import { Button } from "@/components/ui/button";
import { contentInputClass } from "@/components/mh/ellene/content-input-class";

export function PremiumContentFields({
  item,
  title,
  setTitle,
  description,
  setDescription,
  rubric,
  setRubric,
  duration,
  setDuration,
  status,
  setStatus,
  mediaId,
  assetId,
  cover,
  video,
  removeCover,
  setRemoveCover,
  removeVideo,
  setRemoveVideo,
  setCover,
  setVideo,
  busy,
  onSubmit,
  t,
}: {
  item: PremiumItem | undefined;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  description: string;
  setDescription: Dispatch<SetStateAction<string>>;
  rubric: NonNullable<PremiumItem["rubric"]>;
  setRubric: Dispatch<SetStateAction<NonNullable<PremiumItem["rubric"]>>>;
  duration: string;
  setDuration: Dispatch<SetStateAction<string>>;
  status: NonNullable<PremiumItem["status"]>;
  setStatus: Dispatch<SetStateAction<NonNullable<PremiumItem["status"]>>>;
  mediaId: string | null;
  assetId: string | null;
  cover: File | null;
  video: File | null;
  removeCover: boolean;
  setRemoveCover: Dispatch<SetStateAction<boolean>>;
  removeVideo: boolean;
  setRemoveVideo: Dispatch<SetStateAction<boolean>>;
  setCover: Dispatch<SetStateAction<File | null>>;
  setVideo: Dispatch<SetStateAction<File | null>>;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  t: StoreContextValue["t"];
}) {
  return (
    <details className="rounded-lg border border-border bg-background/40 p-3">
      <summary className="cursor-pointer font-medium">
        {item
          ? `${item.title}${item.status && item.status !== "published" ? ` · ${t(`ellene.status.${item.status}`)}` : ""}`
          : `+ ${t("ellene.addExclusive")}`}
      </summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={onSubmit}>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentTitle")}</span>
          <NativeInput
            required
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentRubric")}</span>
          <NativeSelect
            value={rubric}
            onChange={(event) => setRubric(event.target.value as typeof rubric)}
            className={contentInputClass}
          >
            <option value="announcements">{t("ellene.rubric.announcements")}</option>
            <option value="behind_the_scenes">{t("ellene.rubric.behindTheScenes")}</option>
            <option value="creations">{t("ellene.rubric.creations")}</option>
          </NativeSelect>
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>{t("ellene.contentText")}</span>
          <NativeTextarea
            required
            maxLength={10000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={`${contentInputClass} min-h-24 py-2`}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentCover")}</span>
          <NativeInput
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={!!video && (!mediaId || removeCover)}
            onChange={(event) => setCover(event.target.files?.[0] ?? null)}
            className="block w-full text-xs"
          />
          {mediaId && (
            <>
              <span className="block text-xs text-muted-foreground">
                {t("ellene.contentCoverSaved")}
              </span>
              <span className="flex items-center gap-2 text-xs">
                <NativeInput
                  type="checkbox"
                  checked={removeCover}
                  onChange={(event) => setRemoveCover(event.target.checked)}
                />
                {t("ellene.removeCover")}
              </span>
            </>
          )}
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentVideo")}</span>
          <NativeInput
            type="file"
            accept="video/mp4,video/webm"
            onChange={(event) => setVideo(event.target.files?.[0] ?? null)}
            className="block w-full text-xs"
          />
          {assetId && (
            <>
              <span className="block text-xs text-muted-foreground">
                {t("ellene.contentVideoSaved")}
              </span>
              <span className="flex items-center gap-2 text-xs">
                <NativeInput
                  type="checkbox"
                  checked={removeVideo}
                  onChange={(event) => setRemoveVideo(event.target.checked)}
                />
                {t("ellene.removeVideo")}
              </span>
            </>
          )}
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentDuration")}</span>
          <NativeInput
            placeholder="18:42"
            pattern="[0-9]{1,4}:[0-5][0-9]"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentStatus")}</span>
          <NativeSelect
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
            className={contentInputClass}
          >
            <option value="published">{t("ellene.status.published")}</option>
            <option value="draft">{t("ellene.status.draft")}</option>
            <option value="archived">{t("ellene.status.archived")}</option>
          </NativeSelect>
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" size="sm" disabled={busy}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </details>
  );
}
