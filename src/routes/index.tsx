import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Crown, Landmark, Lock } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { fmtDate, fmtDateTime, fmtMoney, fmtNumber, pageHead } from "@/lib/format";
import { IMG } from "@/data/images";
import { PostCard, SectionTitle } from "@/components/mh/layout/ui";
import { Button } from "@/components/ui/button";
import { MediaPreview } from "@/components/mh/media/media-preview";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "The Temple",
      "Home of the MASRI HEAT community: latest posts, Ellene's announcements and upcoming events.",
    ),
  component: Home,
});

function Home() {
  const { t, me, state, isPremium } = useStore((store) => ({
    t: store.t,
    me: store.me,
    isPremium: store.isPremium,
    state: {
      events: store.state.events,
      communityStats: store.state.communityStats,
      lang: store.state.lang,
      homeTabs: store.state.homeTabs,
      posts: store.state.posts,
      announcements: store.state.announcements,
      polls: store.state.polls,
      products: store.state.products,
      gallery: store.state.gallery,
      premium: store.state.premium,
    },
  }));
  const upcoming = state.events
    .filter(
      (e) =>
        e.status !== "completed" && e.status !== "cancelled" && Date.parse(e.date) >= Date.now(),
    )
    .slice(0, 3);
  const next = upcoming[0];
  const stats = [
    { label: t("home.stat.members"), value: fmtNumber(state.communityStats.members, state.lang) },
    {
      label: t("home.stat.posts"),
      value: fmtNumber(state.communityStats.postsThisWeek, state.lang),
    },
    {
      label: t("home.stat.countries"),
      value: fmtNumber(state.communityStats.countries, state.lang),
    },
    { label: t("home.stat.live"), value: next ? fmtDate(next.date, state.lang) : "—" },
  ];
  return (
    <div className="min-w-0 space-y-10">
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
            {state.homeTabs.map((tab, index) => {
              const links = {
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
              const link = links[tab as keyof typeof links];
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

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-card p-4 text-center">
            <div className="font-display text-2xl font-bold text-gold">{s.value}</div>
            <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
              {s.label}
            </div>
          </div>
        ))}
      </section>

      <div className="grid min-w-0 gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0">
          <SectionTitle
            action={
              <Link to="/wall" className="text-sm text-muted-foreground hover:text-primary">
                {t("common.seeAll")}
              </Link>
            }
          >
            {t("home.latestPosts")}
          </SectionTitle>
          <div className="space-y-4">
            {state.posts.slice(0, 3).map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
        <aside className="min-w-0 space-y-10">
          <section>
            <SectionTitle>{t("home.announcements")}</SectionTitle>
            <div className="space-y-3">
              {state.announcements.slice(0, 2).map((a) => (
                <Link
                  key={a.id}
                  to="/ellene"
                  hash={`announcement-${a.id}`}
                  className="block rounded-xl border border-primary/30 bg-card p-4 hover:border-primary"
                >
                  <div className="text-xs text-primary">{fmtDate(a.date, state.lang)}</div>
                  <div className="mt-1 font-semibold">{a.title}</div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.body}</p>
                </Link>
              ))}
            </div>
          </section>
          <section>
            <SectionTitle>{t("home.upcoming")}</SectionTitle>
            <div className="space-y-3">
              {upcoming.map((e) => (
                <article
                  key={e.id}
                  className="flex gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/60"
                >
                  <MediaPreview src={e.image} alt="" className="size-16 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/events"
                      hash={`event-${e.id}`}
                      className="block max-w-full truncate font-medium hover:text-primary"
                    >
                      {e.title}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {fmtDateTime(e.date, state.lang)}
                    </div>
                    <div className="mt-1 text-xs text-accent">{t(`events.kind.${e.kind}`)}</div>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section>
            <SectionTitle
              action={
                <Link to="/oracle" className="text-sm text-muted-foreground hover:text-primary">
                  {t("common.seeAll")}
                </Link>
              }
            >
              {t("nav.oracle")}
            </SectionTitle>
            <div className="space-y-3">
              {state.polls.slice(0, 3).map((poll) => (
                <Link
                  key={poll.id}
                  to="/oracle"
                  hash={`poll-${poll.id}`}
                  className="block min-w-0 rounded-xl border border-border bg-card p-3 hover:border-primary/60"
                >
                  <span className="block truncate font-medium">{poll.question}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t("oracle.votes", {
                      n: poll.options.reduce((total, option) => total + option.votes, 0),
                    })}
                  </span>
                </Link>
              ))}
            </div>
          </section>
          <section>
            <SectionTitle
              action={
                <Link to="/shop" className="text-sm text-muted-foreground hover:text-primary">
                  {t("common.seeAll")}
                </Link>
              }
            >
              {t("nav.shop")}
            </SectionTitle>
            <div className="space-y-3">
              {state.products.slice(0, 3).map((product) => (
                <article
                  key={product.id}
                  className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3"
                >
                  <MediaPreview
                    src={product.image}
                    alt={product.name}
                    className="size-14 shrink-0 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/shop"
                      hash={`product-${product.id}`}
                      className="block truncate font-medium hover:text-primary"
                    >
                      {product.name}
                    </Link>
                    <div className="mt-1 text-xs text-primary">
                      {fmtMoney(product.price, state.lang)}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </aside>
      </div>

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
          {state.gallery.slice(0, 4).map((g) => (
            <article key={g.id} className="overflow-hidden rounded-xl gold-frame">
              <MediaPreview
                src={g.image}
                alt={g.title}
                className="aspect-square w-full"
                mediaClassName="transition-transform duration-500 group-hover:scale-105"
              />
              <Link
                to="/gallery"
                hash={`gallery-${g.id}`}
                className="block bg-veil p-3 text-sm font-medium hover:text-primary"
              >
                {g.title}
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
          {state.premium.slice(0, 3).map((p) => (
            <Link
              key={p.id}
              to="/ellene"
              className="relative overflow-hidden rounded-xl border border-border"
            >
              <img
                src={p.image}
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
                  {p.title}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
