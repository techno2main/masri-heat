import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import type { PostCategory } from "@/data/types";
import { Avatar, PageHeader, PostCard } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/confirmation-context";

const CATS: PostCategory[] = ["discussion", "fanart", "live", "ai"];

export const Route = createFileRoute("/wall")({
  validateSearch: (s: Record<string, unknown>): { cat?: string } =>
    typeof s["cat"] === "string" ? { cat: s["cat"] } : {},
  head: () =>
    pageHead(
      "Community Wall",
      "Share posts, fan art and LIVE moments with the MASRI HEAT community.",
    ),
  component: Wall,
});

function Wall() {
  const { t, state, refresh, me } = useStore();
  const confirm = useConfirmAction();
  const cat = Route.useSearch().cat ?? "all";
  const navigate = Route.useNavigate();
  const [text, setText] = useState("");
  const [category, setCategory] = useState<PostCategory>("discussion");
  const [image, setImage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const posts = cat === "all" ? state.posts : state.posts.filter((p) => p.category === cat);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 1_500_000) {
      toast.error(
        state.lang === "fr" ? "Image trop lourde (1,5 Mo max)." : "Image too large (1.5 MB max).",
      );
      return;
    }
    const r = new FileReader();
    r.onload = () => setImage(String(r.result));
    r.readAsDataURL(f);
  };
  const publish = async () => {
    if (!me || !text.trim()) return;
    if (!(await confirm())) return;
    try {
      let mediaId: string | null = null;
      if (image) {
        const blob = await fetch(image).then((response) => response.blob());
        const file = new File([blob], "community-image.jpg", { type: blob.type || "image/jpeg" });
        const form = new FormData();
        form.append("file", file);
        mediaId = (await api.form<{ id: string }>("/media", form)).id;
      }
      await api.post("/posts", { text: text.trim(), category, mediaId });
      await refresh();
      setText("");
      setImage(null);
      toast.success(t("wall.posted"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("wall.title")} subtitle={t("wall.subtitle")} />
      {me && (
        <div className="mb-6 rounded-xl border border-primary/30 bg-card p-4">
          <div className="flex gap-3">
            <Avatar member={me} />
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("wall.placeholder")}
              aria-label={t("wall.placeholder")}
              className="min-h-20 resize-none"
            />
          </div>
          {image && (
            <div className="relative mt-3">
              <img src={image} alt="" className="max-h-64 w-full rounded-lg object-cover" />
              <Button
                size="icon"
                variant="secondary"
                className="absolute right-2 top-2"
                onClick={() => setImage(null)}
                aria-label={t("wall.removeImage")}
              >
                <X />
              </Button>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <ImagePlus /> {t("wall.addImage")}
            </Button>
            <Select value={category} onValueChange={(v) => setCategory(v as PostCategory)}>
              <SelectTrigger className="h-8 w-40" aria-label={t("wall.category")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {t(`wall.filter.${c}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex-1" />
            <Button onClick={publish} disabled={!text.trim()} className="bg-gold">
              {t("wall.publish")}
            </Button>
          </div>
        </div>
      )}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {(["all", ...CATS] as const).map((c) => (
          <button
            key={c}
            onClick={() => navigate({ to: ".", search: { cat: c } })}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-sm transition-colors",
              cat === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`wall.filter.${c}`)}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {posts.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">{t("wall.empty")}</p>
        ) : (
          posts.map((p) => <PostCard key={p.id} post={p} />)
        )}
      </div>
    </div>
  );
}
