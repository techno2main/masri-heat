import { Link } from "@tanstack/react-router";
import { Crown, Lock } from "lucide-react";
import type { GalleryItem, PremiumItem } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { SectionTitle } from "@/components/mh/layout/ui";
import { MediaPreview } from "@/components/mh/media/media-preview";

export function HomeFeatured({
  gallery,
  premium,
  lang,
  isPremium,
  t,
}: {
  gallery: GalleryItem[];
  premium: PremiumItem[];
  lang: string;
  isPremium: boolean;
  t: StoreContextValue["t"];
}) {
  return (
    <>
      <section>
        <SectionTitle
          action={
            <Link to="/gallery" className="text-sm text-muted-foreground hover:text-primary">
              {t("common.seeAll")}
            </Link>
          }
        >
          {t("home.featuredAi")}
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {gallery.slice(0, 4).map((item) => (
            <article key={item.id} className="overflow-hidden rounded-xl gold-frame">
              <MediaPreview
                src={item.image}
                alt={item.title}
                className="aspect-square w-full"
                mediaClassName="transition-transform duration-500 group-hover:scale-105"
              />
              <Link
                to="/gallery"
                hash={`gallery-${item.id}`}
                className="block bg-veil p-3 text-sm font-medium hover:text-primary"
              >
                {item.title}
              </Link>
            </article>
          ))}
        </div>
      </section>
      <section>
        <SectionTitle
          action={
            <Link to="/ellene" className="text-sm text-muted-foreground hover:text-primary">
              {t("common.seeAll")}
            </Link>
          }
        >
          {t("home.premiumPreview")}
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-3">
          {premium.slice(0, 3).map((item) => (
            <Link
              key={item.id}
              to="/ellene"
              className="relative overflow-hidden rounded-xl border border-border"
            >
              <img
                src={item.image}
                alt=""
                width={640}
                height={360}
                loading="lazy"
                className={`aspect-video w-full object-cover ${isPremium ? "" : "blur-sm brightness-50"}`}
              />
              <div className="absolute inset-0 flex items-end bg-veil p-3">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {isPremium ? (
                    <Crown className="size-4 text-primary" />
                  ) : (
                    <Lock className="size-4 text-primary" />
                  )}
                  {item.title}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
