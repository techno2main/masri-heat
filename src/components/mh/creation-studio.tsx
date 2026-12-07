import { NativeInput } from "@/components/ui/native-fields";
import { useEffect, useState } from "react";
import { ImagePlus, ShieldCheck, Video, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { MediaPreview } from "@/components/mh/media-preview";
import { api, apiErrorText } from "@/lib/api/client";
import type { GalleryItem } from "@/data/types";
import type { GalleryCategory, GalleryCollection } from "@/data/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CreationSection = "gallery" | "sanctuary";

export function CreationForm({
  section,
  categories,
  collections,
  onSubmitted,
  collapsible = false,
}: {
  section: CreationSection;
  categories: GalleryCategory[];
  collections: GalleryCollection[];
  onSubmitted: () => void;
  collapsible?: boolean;
}) {
  const { t, lang } = useStore((store) => ({ t: store.t, lang: store.state.lang }));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tool, setTool] = useState("");
  const [category, setCategory] = useState("");
  const [collection, setCollection] = useState("none");
  const [file, setFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(!collapsible);

  useEffect(() => {
    if (!categories.some((item) => item.slug === category)) setCategory(categories[0]?.slug ?? "");
  }, [categories, category]);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const chooseFile = (next: File | undefined) => {
    if (!next) return;
    const isVideo = next.type === "video/mp4" || next.type === "video/webm";
    const isImage = ["image/jpeg", "image/png", "image/webp"].includes(next.type);
    if (!isVideo && !isImage) {
      toast.error(t("creation.unsupportedMedia"));
      return;
    }
    if (next.size > (isVideo ? 35 : 10) * 1024 * 1024) {
      toast.error(t(isVideo ? "creation.videoTooLarge" : "wall.imageTooLarge"));
      return;
    }
    setFile(next);
    setMediaType(isVideo ? "video" : "image");
  };

  const submit = async () => {
    if (!file || !title.trim() || !description.trim()) return;
    setSaving(true);
    try {
      const upload = new FormData();
      upload.append("file", file, file.name);
      const mediaId = (await api.form<{ id: string }>("/media", upload)).id;
      await api.post<GalleryItem>("/gallery", {
        title: title.trim(),
        description: description.trim(),
        tool: tool.trim(),
        type: mediaType,
        category,
        collection: collection === "none" ? null : collection,
        mediaId,
        section,
      });
      setTitle("");
      setDescription("");
      setTool("");
      setFile(null);
      setCollection("none");
      onSubmitted();
      if (collapsible) setOpen(false);
      toast.success(t("creation.submitted"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSaving(false);
    }
  };

  if (collapsible && !open) {
    return (
      <div className="my-8">
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <ImagePlus /> {t("creation.post")}
        </Button>
      </div>
    );
  }

  return (
    <section className="mb-8 rounded-xl border border-primary/30 bg-card p-5">
      <div className="mb-1 flex items-start justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-gold">{t("creation.share")}</h2>
        {collapsible && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
            <X /> {t("common.close")}
          </Button>
        )}
      </div>
      <p className="mb-4 text-sm text-muted-foreground">{t("creation.reviewNotice")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={160}
          placeholder={t("creation.title")}
          aria-label={t("creation.title")}
        />
        <Input
          value={tool}
          onChange={(event) => setTool(event.target.value)}
          maxLength={120}
          placeholder={t("creation.tool")}
          aria-label={t("creation.tool")}
        />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger aria-label={t("gallery.category")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {categories.map((value) => (
              <SelectItem key={value.slug} value={value.slug}>
                {lang === "fr" ? value.titleFr : value.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={collection} onValueChange={setCollection}>
          <SelectTrigger aria-label={t("gallery.collection")}>
            <SelectValue placeholder={t("gallery.collection")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t("gallery.noCollection")}</SelectItem>
            {collections.map((value) => (
              <SelectItem key={value.slug} value={value.slug}>
                {lang === "fr" ? value.titleFr : value.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm text-muted-foreground hover:text-foreground">
          {mediaType === "video" ? <Video className="size-4" /> : <ImagePlus className="size-4" />}
          <span>{t("creation.chooseMedia")}</span>
          <NativeInput
            className="sr-only"
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.mp4,.webm"
            onChange={(event) => chooseFile(event.target.files?.[0])}
          />
        </label>
      </div>
      <Textarea
        className="mt-3"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        maxLength={5000}
        placeholder={t("creation.description")}
        aria-label={t("creation.description")}
      />
      {preview && (
        <div className="relative mt-3 max-w-sm">
          {mediaType === "video" ? (
            <video
              src={preview}
              controls
              controlsList="nodownload"
              playsInline
              className="max-h-64 w-full rounded-lg"
            />
          ) : (
            <img
              src={preview}
              alt=""
              draggable={false}
              className="max-h-64 w-full rounded-lg object-cover"
            />
          )}
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute right-2 top-2"
            aria-label={t("creation.removeMedia")}
            onClick={() => setFile(null)}
          >
            <X />
          </Button>
        </div>
      )}
      <Button
        type="button"
        className="mt-3 bg-gold"
        disabled={saving || !file || !category || !title.trim() || !description.trim()}
        onClick={() => void submit()}
      >
        <ImagePlus /> {saving ? t("common.loading") : t("creation.submit")}
      </Button>
    </section>
  );
}

export function CreationModeration({
  section,
  onChanged,
}: {
  section: CreationSection;
  onChanged: () => void;
}) {
  const { t, getMember } = useStore((store) => ({ t: store.t, getMember: store.getMember }));
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const rows = await api.get<GalleryItem[]>(`/gallery/submissions?section=${section}`);
      setItems(rows);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // Load once per section when the moderation panel mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const moderate = async (item: GalleryItem, action: "approve" | "reject") => {
    setBusy(item.id);
    try {
      await api.post(`/gallery/${encodeURIComponent(item.id)}/moderation`, { action });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      onChanged();
      toast.success(t(action === "approve" ? "creation.approved" : "creation.rejected"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mb-8 rounded-xl border border-primary/30 bg-card p-5">
      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-gold">
        <ShieldCheck className="size-5" /> {t("creation.moderation")}
      </h2>
      {loading ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("creation.noPending")}</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const creator = item.creatorId ? getMember(item.creatorId) : undefined;
            return (
              <article
                key={item.id}
                className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[9rem_1fr]"
              >
                <MediaPreview
                  src={item.type === "video" ? (item.mediaUrl ?? item.image) : item.image}
                  type={item.type}
                  poster={item.type === "video" ? item.image : undefined}
                  alt={item.title}
                  className="aspect-square w-full rounded-md"
                />
                <div className="min-w-0">
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t("creation.postedBy", {
                      name: creator?.displayName ?? item.creatorName ?? "—",
                    })}
                  </p>
                  <p className="mt-2 text-sm">{item.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      disabled={busy === item.id}
                      onClick={() => void moderate(item, "approve")}
                      className="bg-gold"
                    >
                      {t("creation.approve")}
                    </Button>
                    <Button
                      disabled={busy === item.id}
                      variant="outline"
                      onClick={() => void moderate(item, "reject")}
                    >
                      {t("creation.reject")}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
