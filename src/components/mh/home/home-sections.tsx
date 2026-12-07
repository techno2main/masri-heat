import { Link } from "@tanstack/react-router";
import type { Announcement, EventItem, Poll, Post, Product } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { fmtDate, fmtDateTime, fmtMoney } from "@/lib/format";
import { PostCard, SectionTitle } from "@/components/mh/layout/ui";
import { MediaPreview } from "@/components/mh/media/media-preview";

export function HomeSections({
  posts,
  announcements,
  events,
  polls,
  products,
  lang,
  t,
}: {
  posts: Post[];
  announcements: Announcement[];
  events: EventItem[];
  polls: Poll[];
  products: Product[];
  lang: string;
  t: StoreContextValue["t"];
}) {
  return (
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
          {posts.slice(0, 3).map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      </section>
      <aside className="min-w-0 space-y-10">
        <section>
          <SectionTitle>{t("home.announcements")}</SectionTitle>
          <div className="space-y-3">
            {announcements.slice(0, 2).map((item) => (
              <Link
                key={item.id}
                to="/ellene"
                hash={`announcement-${item.id}`}
                className="block rounded-xl border border-primary/30 bg-card p-4 hover:border-primary"
              >
                <div className="text-xs text-primary">{fmtDate(item.date, lang)}</div>
                <div className="mt-1 font-semibold">{item.title}</div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.body}</p>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <SectionTitle>{t("home.upcoming")}</SectionTitle>
          <div className="space-y-3">
            {events.map((event) => (
              <article
                key={event.id}
                className="flex gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/60"
              >
                <MediaPreview src={event.image} alt="" className="size-16 shrink-0 rounded-md" />
                <div className="min-w-0 flex-1">
                  <Link
                    to="/events"
                    hash={`event-${event.id}`}
                    className="block max-w-full truncate font-medium hover:text-primary"
                  >
                    {event.title}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    {fmtDateTime(event.date, lang)}
                  </div>
                  <div className="mt-1 text-xs text-accent">{t(`events.kind.${event.kind}`)}</div>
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
            {polls.slice(0, 3).map((poll) => (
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
            {products.slice(0, 3).map((product) => (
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
                  <div className="mt-1 text-xs text-primary">{fmtMoney(product.price, lang)}</div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}
