import { NativeInput } from "@/components/ui/native-fields";
import { CreationPreview } from "./creation-preview";
import { chooseCreationFile } from "./creation-file";
import { useEffect, useState } from "react";
import { ImagePlus, ShieldCheck, Video, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { MediaPreview } from "@/components/mh/media/media-preview";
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

export type CreationSection = "gallery" | "sanctuary";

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

  const chooseFile = (next: File | undefined) => chooseCreationFile(next, t, setFile, setMediaType);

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
      <CreationPreview preview={preview} mediaType={mediaType} onRemove={() => setFile(null)} />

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

export { CreationModeration } from "./creation-moderation";
