import { useState } from "react";
import { Play, Search } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function MediaPreview({
  src,
  type = "image",
  poster,
  alt = "",
  className,
  mediaClassName,
  imagePosition,
  imageZoom = 100,
  loading = "lazy",
  fetchPriority = "auto",
  triggerOnly = false,
  compactIcon = false,
  hideIcon = false,
  stopClickPropagation = false,
}: {
  src: string;
  type?: "image" | "video";
  poster?: string | undefined;
  alt?: string;
  className?: string;
  mediaClassName?: string;
  imagePosition?: { x: number; y: number };
  imageZoom?: number;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  triggerOnly?: boolean;
  compactIcon?: boolean;
  hideIcon?: boolean;
  stopClickPropagation?: boolean;
}) {
  const t = useStore((store) => store.t);
  const [open, setOpen] = useState(false);
  const video = type === "video";
  const label = alt ? `${t("media.openFull")}: ${alt}` : t("media.openFull");

  return (
    <>
      <button
        type="button"
        className={cn("group relative block overflow-hidden", className)}
        aria-label={label}
        title={label}
        onClick={(event) => {
          if (stopClickPropagation) {
            event.preventDefault();
            event.stopPropagation();
          }
          setOpen(true);
        }}
      >
        {triggerOnly ? null : video && !poster ? (
          <video
            src={src}
            muted
            playsInline
            preload="none"
            aria-hidden="true"
            className={cn("block h-full w-full object-cover", mediaClassName)}
          />
        ) : (
          <img
            src={video ? poster : src}
            alt=""
            draggable={false}
            loading={loading}
            fetchPriority={fetchPriority}
            style={
              imagePosition
                ? {
                    objectPosition: `${imagePosition.x}% ${imagePosition.y}%`,
                    objectFit: imageZoom < 100 ? "contain" : "cover",
                    transform: imageZoom === 100 ? undefined : `scale(${imageZoom / 100})`,
                    transformOrigin: `${imagePosition.x}% ${imagePosition.y}%`,
                  }
                : undefined
            }
            className={cn("block h-full w-full object-cover", mediaClassName)}
          />
        )}
        {!triggerOnly && video && (
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <span className="rounded-full bg-background/75 p-2 text-primary shadow-md">
              <Play className="size-5 fill-current" />
            </span>
          </span>
        )}
        {!hideIcon && !(triggerOnly && compactIcon) && (
          <span
            className={cn(
              "absolute right-2 top-2 rounded-full bg-background/85 text-foreground shadow-md transition-colors group-hover:bg-primary group-hover:text-primary-foreground",
              compactIcon ? "p-1 [&_svg]:size-3" : "p-2",
            )}
            aria-hidden="true"
          >
            <Search className="size-4" />
          </span>
        )}
      </button>
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[96vw] border-border bg-background/95 p-3 sm:max-w-[96vw]">
            <DialogTitle className="sr-only">{alt || t("media.title")}</DialogTitle>
            {video ? (
              <video
                src={src}
                poster={poster}
                controls
                controlsList="nodownload"
                playsInline
                autoPlay
                className="mx-auto max-h-[78dvh] max-w-full rounded-md object-contain"
              />
            ) : (
              <img
                src={src}
                alt={alt}
                draggable={false}
                className="mx-auto max-h-[78dvh] max-w-full rounded-md object-contain"
              />
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
