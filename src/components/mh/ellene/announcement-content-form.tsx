import { NativeInput, NativeSelect, NativeTextarea } from "@/components/ui/native-fields";
import { useState } from "react";
import { type StoreContextValue } from "@/lib/store-context";
import { Announcement } from "@/data/types";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { toast } from "sonner";
import { contentInputClass } from "@/components/mh/ellene/content-input-class";

export function AnnouncementContentForm({
  item,
  refresh,
  t,
}: {
  item?: Announcement;
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [kind, setKind] = useState<Announcement["kind"]>(item?.kind ?? "announcement");
  const [date, setDate] = useState(item?.date ?? new Date().toISOString().slice(0, 10));
  const [mediaId, setMediaId] = useState(item?.mediaId ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [removeMedia, setRemoveMedia] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      let nextMediaId = removeMedia ? null : mediaId;
      if (file) {
        const upload = new FormData();
        upload.set("file", file);
        nextMediaId = (await api.form<{ id: string }>("/media", upload)).id;
      }
      const payload = {
        kind,
        title,
        body,
        mediaId: nextMediaId,
        publishedOn: date,
        status: "published",
      };
      if (item) await api.patch(`/announcements/${encodeURIComponent(item.id)}`, payload);
      else await api.post("/announcements", payload);
      await refresh();
      toast.success(t("admin.saved"));
      if (!item) {
        setTitle("");
        setBody("");
        setKind("announcement");
        setDate(new Date().toISOString().slice(0, 10));
        setMediaId(null);
        setFile(null);
        setRemoveMedia(false);
      } else {
        setMediaId(nextMediaId);
        setFile(null);
        setRemoveMedia(false);
      }
    } catch {
      toast.error(t("error.server"));
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    if (!item || !window.confirm(t("common.confirmAction"))) return;
    setBusy(true);
    try {
      await api.delete(`/announcements/${encodeURIComponent(item.id)}`);
      await refresh();
      toast.success(t("admin.saved"));
    } catch {
      toast.error(t("error.server"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="rounded-lg border border-border bg-background/40 p-3">
      <summary className="cursor-pointer font-medium">
        {item ? item.title : `+ ${t("ellene.addAnnouncement")}`}
      </summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void save(event)}>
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
          <span>{t("ellene.contentType")}</span>
          <NativeSelect
            value={kind}
            onChange={(event) => setKind(event.target.value as Announcement["kind"])}
            className={contentInputClass}
          >
            <option value="announcement">{t("ellene.contentAnnouncement")}</option>
            <option value="news">{t("ellene.contentNews")}</option>
            <option value="photo">{t("ellene.contentPhoto")}</option>
            <option value="video">{t("ellene.contentVideo")}</option>
          </NativeSelect>
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>{t("ellene.contentText")}</span>
          <NativeTextarea
            required
            maxLength={20000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className={`${contentInputClass} min-h-24 py-2`}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentDate")}</span>
          <NativeInput
            required
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={contentInputClass}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{t("ellene.contentCover")}</span>
          <NativeInput
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="block w-full text-xs"
          />
          {mediaId && (
            <span className="block text-xs text-muted-foreground">
              {t("ellene.contentCoverSaved")}
            </span>
          )}
          {mediaId && (
            <span className="flex items-center gap-2 text-xs">
              <NativeInput
                type="checkbox"
                checked={removeMedia}
                onChange={(event) => setRemoveMedia(event.target.checked)}
              />
              {t("ellene.removeCover")}
            </span>
          )}
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" size="sm" disabled={busy}>
            {t("common.save")}
          </Button>
          {item && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void archive()}
            >
              {t("ellene.archiveContent")}
            </Button>
          )}
        </div>
      </form>
    </details>
  );
}
