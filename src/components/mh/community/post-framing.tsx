import { useRef, useState } from "react";
import { Crop } from "lucide-react";
import type { Post } from "@/data/types";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export function PostFraming({ post, meId }: { post: Post; meId: string | undefined }) {
  const { update, t } = useStore((store) => ({ update: store.update, t: store.t }));
  const [framingOpen, setFramingOpen] = useState(false);
  const [framingX, setFramingX] = useState(post.mediaPositionX ?? 50);
  const [framingY, setFramingY] = useState(post.mediaPositionY ?? 50);
  const [framingZoom, setFramingZoom] = useState(post.mediaZoom ?? 100);
  const [savingFraming, setSavingFraming] = useState(false);
  const framingPreviewRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(
    null,
  );
  const saveFraming = async () => {
    setSavingFraming(true);
    try {
      const saved = await api.patch<{ x: number; y: number; zoom: number }>(
        `/posts/${encodeURIComponent(post.id)}/framing`,
        {
          x: framingX,
          y: framingY,
          zoom: framingZoom,
        },
      );
      update((current) => ({
        ...current,
        posts: current.posts.map((item) =>
          item.id === post.id
            ? {
                ...item,
                mediaPositionX: saved.x,
                mediaPositionY: saved.y,
                mediaZoom: saved.zoom,
              }
            : item,
        ),
      }));
      setFramingOpen(false);
      toast.success(t("wall.framingSaved"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSavingFraming(false);
    }
  };
  if (!post.image || post.mediaType === "video" || meId !== post.authorId) return null;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="mt-1"
        onClick={() => {
          setFramingX(post.mediaPositionX ?? 50);
          setFramingY(post.mediaPositionY ?? 50);
          setFramingZoom(post.mediaZoom ?? 100);
          setFramingOpen(true);
        }}
      >
        <Crop className="size-4" /> {t("wall.adjustFraming")}
      </Button>
      <Dialog open={framingOpen} onOpenChange={setFramingOpen}>
        <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("wall.adjustFraming")}</DialogTitle>
            <DialogDescription>{t("wall.framingDescription")}</DialogDescription>
          </DialogHeader>
          <div
            ref={framingPreviewRef}
            className="aspect-video touch-none cursor-grab overflow-hidden rounded-lg bg-black active:cursor-grabbing"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              dragStart.current = {
                pointerX: event.clientX,
                pointerY: event.clientY,
                x: framingX,
                y: framingY,
              };
            }}
            onPointerMove={(event) => {
              const start = dragStart.current;
              const bounds = framingPreviewRef.current?.getBoundingClientRect();
              if (!start || !bounds) return;
              setFramingX(
                Math.max(
                  0,
                  Math.min(100, start.x - ((event.clientX - start.pointerX) / bounds.width) * 100),
                ),
              );
              setFramingY(
                Math.max(
                  0,
                  Math.min(100, start.y - ((event.clientY - start.pointerY) / bounds.height) * 100),
                ),
              );
            }}
            onPointerUp={() => {
              dragStart.current = null;
            }}
            onPointerCancel={() => {
              dragStart.current = null;
            }}
          >
            <img
              src={post.image}
              alt=""
              draggable={false}
              className="pointer-events-none h-full w-full"
              style={{
                objectPosition: `${framingX}% ${framingY}%`,
                objectFit: framingZoom < 100 ? "contain" : "cover",
                transform: `scale(${framingZoom / 100})`,
                transformOrigin: `${framingX}% ${framingY}%`,
              }}
            />
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">{t("wall.framingDragHint")}</p>
          <div className="space-y-4">
            <label className="block space-y-2 text-sm">
              <span>{t("wall.framingHorizontal")}</span>
              <Slider
                min={0}
                max={100}
                step={1}
                value={[framingX]}
                onValueChange={(v) => setFramingX(v[0] ?? 50)}
                aria-label={t("wall.framingHorizontal")}
              />
            </label>
            <label className="block space-y-2 text-sm">
              <span>{t("wall.framingVertical")}</span>
              <Slider
                min={0}
                max={100}
                step={1}
                value={[framingY]}
                onValueChange={(v) => setFramingY(v[0] ?? 50)}
                aria-label={t("wall.framingVertical")}
              />
            </label>
            <label className="block space-y-2 text-sm">
              <span>{t("wall.framingZoom", { n: framingZoom })}</span>
              <Slider
                min={50}
                max={200}
                step={1}
                value={[framingZoom]}
                onValueChange={(v) => setFramingZoom(v[0] ?? 100)}
                aria-label={t("wall.framingZoom", { n: framingZoom })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFramingOpen(false)}
              disabled={savingFraming}
            >
              {t("common.cancel")}
            </Button>
            <Button onClick={() => void saveFraming()} disabled={savingFraming}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
