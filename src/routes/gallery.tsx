import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { fmtDate, pageHead } from "@/lib/format";
import { GALLERY } from "@/data/mock";
import type { GalleryItem } from "@/data/types";
import { MemberName, PageHeader, SectionTitle } from "@/components/mh/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const CATS = ["deities", "architecture", "artifacts", "portraits"] as const;

export const Route = createFileRoute("/gallery")({
  validateSearch: (s: Record<string, unknown>): { type?: string; cat?: string } => ({
    ...(typeof s["type"] === "string" ? { type: s["type"] } : {}),
    ...(typeof s["cat"] === "string" ? { cat: s["cat"] } : {}),
  }),
  head: () =>
    pageHead("AI Gallery", "Ellene's AI artistic universe and the community's creations."),
  component: Gallery,
});

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1 text-sm",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Gallery() {
  const { t, state, getMember } = useStore();
  const search = Route.useSearch();
  const type = search.type ?? "all";
  const cat = search.cat ?? "all";
  const navigate = Route.useNavigate();
  const [item, setItem] = useState<GalleryItem | null>(null);
  const list = GALLERY.filter(
    (g) => (type === "all" || g.type === type) && (cat === "all" || g.category === cat),
  );
  const collections = [...new Set(GALLERY.map((g) => g.collection))];
  const creator = item ? getMember(item.creatorId) : undefined;
  return (
    <div>
      <PageHeader title={t("gallery.title")} subtitle={t("gallery.subtitle")} />
      <section className="mb-8">
        <SectionTitle>{t("gallery.collections")}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-3">
          {collections.map((c) => {
            const items = GALLERY.filter((g) => g.collection === c);
            return (
              <div key={c} className="relative overflow-hidden rounded-xl gold-frame">
                <img
                  src={items[0]?.image}
                  alt=""
                  loading="lazy"
                  className="h-32 w-full object-cover"
                />
                <div className="absolute inset-0 flex flex-col justify-end bg-veil p-3">
                  <span className="font-display font-semibold text-gold">{c}</span>
                  <span className="text-xs text-muted-foreground">
                    {t("gallery.pieces", { n: items.length })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {(["all", "image", "video"] as const).map((v) => (
          <Chip
            key={v}
            active={type === v}
            onClick={() =>
              navigate({
                to: ".",
                search: (p: { type?: string; cat?: string }) => ({ ...p, type: v }),
              })
            }
          >
            {v === "all" ? t("common.all") : t(v === "image" ? "gallery.images" : "gallery.videos")}
          </Chip>
        ))}
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        <Chip
          active={cat === "all"}
          onClick={() =>
            navigate({
              to: ".",
              search: (p: { type?: string; cat?: string }) => ({ ...p, cat: "all" }),
            })
          }
        >
          {t("common.all")}
        </Chip>
        {CATS.map((c) => (
          <Chip
            key={c}
            active={cat === c}
            onClick={() =>
              navigate({
                to: ".",
                search: (p: { type?: string; cat?: string }) => ({ ...p, cat: c }),
              })
            }
          >
            {t(`gallery.cat.${c}`)}
          </Chip>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{t("common.empty")}</p>
      ) : (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
          {list.map((g, i) => (
            <button
              key={g.id}
              onClick={() => setItem(g)}
              className="group relative mb-3 block w-full overflow-hidden rounded-xl border border-border text-left"
            >
              <img
                src={g.image}
                alt={g.title}
                loading="lazy"
                className={cn(
                  "w-full object-cover transition-transform duration-500 group-hover:scale-105",
                  i % 3 === 0 ? "aspect-3/4" : "aspect-square",
                )}
              />
              {g.type === "video" && (
                <Play className="absolute right-2 top-2 size-5 text-primary" />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-veil p-3 pt-10 text-sm font-medium">
                {g.title}
              </div>
            </button>
          ))}
        </div>
      )}
      <Dialog open={!!item} onOpenChange={(o) => !o && setItem(null)}>
        <DialogContent className="max-w-3xl">
          {item && (
            <>
              <DialogHeader>
                <DialogTitle>{item.title}</DialogTitle>
              </DialogHeader>
              <img
                src={item.image}
                alt={item.title}
                className="max-h-[60vh] w-full rounded-lg object-cover"
              />
              <p className="text-sm text-foreground/85">{item.description}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.creator")}</dt>
                  <dd>{creator ? <MemberName member={creator} /> : "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.tool")}</dt>
                  <dd>{item.tool}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.collection")}</dt>
                  <dd>{item.collection}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("gallery.created")}</dt>
                  <dd>{fmtDate(item.createdAt, state.lang)}</dd>
                </div>
              </dl>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
