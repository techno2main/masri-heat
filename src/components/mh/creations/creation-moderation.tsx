import type { CreationSection } from "./creation-studio";
import { NativeInput } from "@/components/ui/native-fields";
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
