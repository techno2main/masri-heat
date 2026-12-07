import { Link } from "@tanstack/react-router";
import { ArrowRight, Landmark } from "lucide-react";
import type { Member } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { IMG } from "@/data/images";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { Button } from "@/components/ui/button";

const HOME_LINKS = {
  wall: { to: "/wall", key: "nav.wall" },
  ellene: { to: "/ellene", key: "nav.ellene" },
  newsletters: { to: "/newsletters", key: "nav.newsletters" },
  members: { to: "/members", key: "nav.members" },
  events: { to: "/events", key: "nav.events" },
  gallery: { to: "/gallery", key: "nav.gallery" },
  shop: { to: "/shop", key: "nav.shop" },
  oracle: { to: "/oracle", key: "nav.oracle" },
  membership: { to: "/membership", key: "nav.membership" },
} as const;

export function HomeHero({
  homeTabs,
  me,
  t,
}: {
  homeTabs: string[];
  me: Member | null;
  t: StoreContextValue["t"];
}) {
  return (
    <section className="relative h-88 overflow-hidden rounded-2xl gold-frame sm:h-104">
      <img
        src={IMG.templeHero}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover"
      />
      <MediaPreview
        src={IMG.templeHero}
        alt={t("home.heroTitle")}
        triggerOnly
        className="absolute right-4 top-4 z-20 size-10 rounded-full bg-background/50 p-2"
      />
      <div className="pointer-events-none absolute inset-0 bg-veil" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-6 sm:p-10">
        <p className="text-sm uppercase tracking-[0.3em] text-primary">
          {t("home.welcome", { name: me?.displayName.split(" ")[0] ?? "" })}
        </p>
        <h1 className="mt-2 flex items-center gap-3 text-4xl font-bold text-gold sm:text-6xl">
          <Landmark aria-hidden="true" className="size-8 shrink-0 text-primary sm:size-10" />
          {t("home.heroTitle")}
        </h1>
        <p className="mt-3 max-w-xl text-foreground/85">{t("home.heroText")}</p>
        <div className="pointer-events-auto mt-5 flex flex-wrap gap-3">
          {homeTabs.map((tab, index) => {
            const link = HOME_LINKS[tab as keyof typeof HOME_LINKS];
            if (!link) return null;
            return (
              <Button
                key={tab}
                asChild
                className={index === 0 ? "bg-gold shadow-gold" : ""}
                variant={index === 0 ? "default" : "outline"}
              >
                <Link to={link.to as never}>
                  {t(link.key)}
                  {index === 0 && <ArrowRight />}
                </Link>
              </Button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
