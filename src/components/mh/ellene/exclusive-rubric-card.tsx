import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { type StoreContextValue } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { ExclusiveSlide } from "@/components/mh/ellene/exclusive-slide";

export function ExclusiveRubricCard({
  id,
  title,
  items,
  isPremium,
  t,
}: {
  id: string;
  title: string;
  items: ExclusiveSlide[];
  isPremium: boolean;
  t: StoreContextValue["t"];
}) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const itemKey = items.map((item) => item.id).join("|");
  const highlightedId =
    typeof window === "undefined" ? "" : decodeURIComponent(window.location.hash.slice(1));
  const navigate = (direction: -1 | 1) => {
    const element = track.current;
    if (!element) return;
    element.scrollBy({ left: direction * element.clientWidth, behavior: "smooth" });
  };
  const updateActive = () => {
    const element = track.current;
    if (element?.clientWidth) {
      setActive(Math.min(items.length - 1, Math.round(element.scrollLeft / element.clientWidth)));
    }
  };
  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    const targetIndex = itemKey.split("|").indexOf(hash);
    if (targetIndex < 0) return;
    const element = track.current;
    if (!element) return;
    requestAnimationFrame(() => {
      element.scrollTo({ left: targetIndex * element.clientWidth, behavior: "smooth" });
      setActive(targetIndex);
    });
  }, [itemKey]);

  return (
    <article
      id={`exclusive-${id}`}
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-card"
    >
      <header className="flex min-h-14 items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
        <h3 className="min-w-0 truncate font-display text-sm font-semibold text-primary sm:text-base">
          {title}
        </h3>
        {items.length > 1 && (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-7"
              aria-label={t("common.previous")}
              onClick={() => navigate(-1)}
              disabled={active === 0}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-7"
              aria-label={t("common.next")}
              onClick={() => navigate(1)}
              disabled={active >= items.length - 1}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </header>
      {items.length ? (
        <>
          <div
            ref={track}
            onScroll={updateActive}
            role="region"
            className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none [&::-webkit-scrollbar]:hidden"
            aria-label={title}
          >
            {items.map((item) => {
              const playable = item.mediaType === "video" && !!item.mediaUrl;
              return (
                <section
                  key={item.id}
                  id={item.id}
                  className={`w-full min-w-0 shrink-0 snap-center ${highlightedId === item.id ? "rounded-lg ring-2 ring-primary shadow-[0_0_24px_hsl(var(--primary)/0.28)]" : ""}`}
                >
                  <div className="relative">
                    <MediaPreview
                      src={playable ? item.mediaUrl! : item.image}
                      type={playable ? "video" : "image"}
                      poster={playable ? item.image : undefined}
                      alt={item.title}
                      className="aspect-4/3 w-full"
                      mediaClassName="object-cover"
                    />
                    {!isPremium && (
                      <span className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-background/35 backdrop-blur-sm">
                        <Lock className="size-6 text-primary" />
                      </span>
                    )}
                    {item.duration && (
                      <span className="absolute bottom-2 right-2 rounded bg-background/85 px-1.5 py-0.5 text-xs">
                        {item.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-3 sm:p-4">
                    <h4 className="line-clamp-2 min-h-10 text-sm font-semibold sm:text-base">
                      {item.title}
                    </h4>
                    <p className="mt-1 line-clamp-3 min-h-15 text-xs text-muted-foreground sm:text-sm">
                      {item.description}
                    </p>
                  </div>
                </section>
              );
            })}
          </div>
          <footer className="flex min-h-9 items-center justify-between border-t border-border px-3 text-xs text-muted-foreground sm:px-4">
            <span>
              {t("ellene.rubric.itemPosition", { current: active + 1, total: items.length })}
            </span>
            <span>{t("ellene.rubric.mediaCount", { count: items.length })}</span>
          </footer>
        </>
      ) : (
        <p className="flex aspect-4/3 items-center justify-center px-4 text-center text-sm text-muted-foreground">
          {t("ellene.rubric.empty")}
        </p>
      )}
    </article>
  );
}
