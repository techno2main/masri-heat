import { createFileRoute } from "@tanstack/react-router";
import { useStore } from "@/lib/store-context";
import { fmtDate, fmtNumber, pageHead } from "@/lib/format";
import { HomeFeatured } from "@/components/mh/home/home-featured";
import { HomeHero } from "@/components/mh/home/home-hero";
import { HomeSections } from "@/components/mh/home/home-sections";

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
      (event) =>
        event.status !== "completed" &&
        event.status !== "cancelled" &&
        Date.parse(event.date) >= Date.now(),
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
      <HomeHero homeTabs={state.homeTabs} me={me} t={t} />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border bg-card p-4 text-center">
            <div className="font-display text-2xl font-bold text-gold">{stat.value}</div>
            <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
              {stat.label}
            </div>
          </div>
        ))}
      </section>
      <HomeSections
        posts={state.posts}
        announcements={state.announcements}
        events={upcoming}
        polls={state.polls}
        products={state.products}
        lang={state.lang}
        t={t}
      />
      <HomeFeatured
        gallery={state.gallery}
        premium={state.premium}
        lang={state.lang}
        isPremium={isPremium}
        t={t}
      />
    </div>
  );
}
