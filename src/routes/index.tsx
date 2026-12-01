import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Crown, Landmark, Lock } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { fmtDate, fmtDateTime, fmtNumber, pageHead } from "@/lib/format";
import { IMG } from "@/data/images";
import { PostCard, SectionTitle } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "The Temple",
      "Home of the MASRI HEAT community: latest posts, Ellene's announcements and upcoming events.",
    ),
  component: Home,
});

function Home() {
  const { t, me, state, isPremium } = useStore();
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
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-2xl gold-frame">
        <img
          src={IMG.templeHero}
          alt=""
          fetchPriority="high"
          className="h-88 w-full object-cover sm:h-104"
        />
        <div className="absolute inset-0 bg-veil" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
          <p className="text-sm uppercase tracking-[0.3em] text-primary">
            {t("home.welcome", { name: me?.displayName.split(" ")[0] ?? "" })}
          </p>
          <h1 className="mt-2 flex items-center gap-3 text-4xl font-bold text-gold sm:text-6xl">
            <Landmark aria-hidden="true" className="size-8 shrink-0 text-primary sm:size-10" />
            {t("home.heroTitle")}
          </h1>
          <p className="mt-3 max-w-xl text-foreground/85">{t("home.heroText")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild className="bg-gold shadow-gold">
              <Link to="/wall">
                {t("nav.wall")} <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/ellene">{t("nav.ellene")}</Link>
            </Button>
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

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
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
        <aside className="space-y-10">
          <section>
            <SectionTitle>{t("home.announcements")}</SectionTitle>
            <div className="space-y-3">
              {state.announcements.slice(0, 2).map((a) => (
                <Link
                  key={a.id}
                  to="/ellene"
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
                <Link
                  key={e.id}
                  to="/events"
                  className="flex gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/60"
                >
                  <img
                    src={e.image}
                    alt=""
                    loading="lazy"
                    className="size-16 shrink-0 rounded-md object-cover"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-medium">{e.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {fmtDateTime(e.date, state.lang)}
                    </div>
                    <div className="mt-1 text-xs text-accent">{t(`events.kind.${e.kind}`)}</div>
                  </div>
                </Link>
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
            <Link
              key={g.id}
              to="/gallery"
              className="group relative overflow-hidden rounded-xl gold-frame"
            >
              <img
                src={g.image}
                alt={g.title}
                loading="lazy"
                className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-x-0 bottom-0 bg-veil p-3 pt-10 text-sm font-medium">
                {g.title}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle
          action={
            <Link to="/sanctuary" className="text-sm text-muted-foreground hover:text-primary">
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
              to="/sanctuary"
              className="relative overflow-hidden rounded-xl border border-border"
            >
              <img
                src={p.image}
                alt=""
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
