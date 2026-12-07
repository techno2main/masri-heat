import { useState } from "react";
import type { StoreContextValue } from "@/lib/store-context";
import type { PremiumItem } from "@/data/types";
import { api } from "@/lib/api/client";
import { toast } from "sonner";
import { PremiumContentFields } from "@/components/mh/ellene/premium-content-fields";

export function PremiumContentForm({
  item,
  refresh,
  t,
  onSaved,
}: {
  item?: PremiumItem;
  refresh: StoreContextValue["refresh"];
  t: StoreContextValue["t"];
  onSaved: (item: PremiumItem) => void;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [rubric, setRubric] = useState<NonNullable<PremiumItem["rubric"]>>(
    item?.rubric ?? "creations",
  );
  const [duration, setDuration] = useState(item?.duration ?? "");
  const [status, setStatus] = useState<NonNullable<PremiumItem["status"]>>(
    item?.status ?? "published",
  );
  const [mediaId, setMediaId] = useState(item?.mediaId ?? null);
  const [assetId, setAssetId] = useState(item?.assetId ?? null);
  const [removeCover, setRemoveCover] = useState(false);
  const [removeVideo, setRemoveVideo] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      let nextMediaId = removeCover ? null : mediaId;
      let nextAssetId = removeVideo ? null : assetId;
      if (cover) {
        const upload = new FormData();
        upload.set("file", cover);
        nextMediaId = (await api.form<{ id: string }>("/media", upload)).id;
      }
      if (video) {
        const upload = new FormData();
        upload.set("file", video);
        nextAssetId = (await api.form<{ id: string }>("/media", upload)).id;
      }
      const payload = {
        title,
        description,
        rubric,
        mediaId: nextMediaId,
        assetId: nextAssetId,
        duration,
        status,
      };
      const saved = item
        ? await api.patch<PremiumItem>(
            `/admin/premium-items/${encodeURIComponent(item.id)}`,
            payload,
          )
        : await api.post<PremiumItem>("/admin/premium-items", payload);
      onSaved(saved);
      await refresh();
      toast.success(t("admin.saved"));
      setMediaId(nextMediaId);
      setAssetId(nextAssetId);
      setCover(null);
      setVideo(null);
      setRemoveCover(false);
      setRemoveVideo(false);
      if (!item) {
        setTitle("");
        setDescription("");
        setRubric("creations");
        setDuration("");
        setStatus("published");
        setMediaId(null);
        setAssetId(null);
      }
    } catch {
      toast.error(t("error.server"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PremiumContentFields
      item={item}
      title={title}
      setTitle={setTitle}
      description={description}
      setDescription={setDescription}
      rubric={rubric}
      setRubric={setRubric}
      duration={duration}
      setDuration={setDuration}
      status={status}
      setStatus={setStatus}
      mediaId={mediaId}
      assetId={assetId}
      cover={cover}
      video={video}
      removeCover={removeCover}
      setRemoveCover={setRemoveCover}
      removeVideo={removeVideo}
      setRemoveVideo={setRemoveVideo}
      setCover={setCover}
      setVideo={setVideo}
      busy={busy}
      onSubmit={(event) => void save(event)}
      t={t}
    />
  );
}
