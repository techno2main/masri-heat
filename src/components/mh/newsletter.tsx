import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock, Mail, MailCheck, MailX, PenLine } from "lucide-react";
import { toast } from "sonner";
import type { Newsletter, NewsletterSummary } from "@/data/types";
import { fmtDate } from "@/lib/format";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MemberName } from "./ui";
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { MediaPreview } from "@/components/mh/media-preview";

/** Subscription status card: works for every demo account, persisted with the store. */
export function NewsletterSubscription({ className }: { className?: string }) {
  const { t, me, subscribed, refresh } = useStore((store) => ({
    t: store.t,
    me: store.me,
    subscribed: !!store.me && store.state.newsletterSubscribed.includes(store.me.id),
    refresh: store.refresh,
  }));
  const confirm = useConfirmAction();
  const toggle = async () => {
    if (!me) return;
    if (!(await confirm())) return;
    const request = subscribed
      ? api.delete("/newsletters/subscription")
      : api.put("/newsletters/subscription");
    void request
      .then(() => refresh())
      .then(() => toast.success(t(subscribed ? "news.unsubscribedToast" : "news.subscribedToast")))
      .catch((error: unknown) => toast.error(apiErrorText(t, error)));
  };
  const Icon = subscribed ? MailCheck : Mail;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-xl border p-4 sm:p-5",
        subscribed ? "border-primary/50 bg-primary/5" : "border-border bg-card",
        className,
      )}
    >
      <span
        className={cn(
          "rounded-full p-2.5",
          subscribed ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {t("news.status")}
        </p>
        <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold">
          <span
            className={cn(
              "size-2 rounded-full",
              subscribed ? "bg-primary" : "bg-muted-foreground/60",
            )}
            aria-hidden
          />
          <span className={cn(subscribed ? "text-primary" : "text-foreground")}>
            {t(subscribed ? "news.subscribed" : "news.notSubscribed")}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t(subscribed ? "news.subscribedText" : "news.notSubscribedText")}
        </p>
      </div>
      <Button
        variant={subscribed ? "outline" : "default"}
        size="sm"
        onClick={toggle}
        disabled={!me}
      >
        {subscribed ? <MailX /> : <Mail />}
        {t(subscribed ? "news.unsubscribe" : "news.subscribe")}
      </Button>
    </div>
  );
}

function NewsletterBlockArticle({ newsletter, index }: { newsletter: Newsletter; index: number }) {
  const block = newsletter.blocks[index]!;
  const key = `${newsletter.id}-${index}`;
  switch (block.kind) {
    case "intro":
      return (
        <p key={key} className="text-lg leading-relaxed text-foreground/90">
          {block.text}
        </p>
      );
    case "heading":
      return (
        <h3 key={key} className="mt-8 font-display text-xl font-semibold text-gold">
          {block.text}
        </h3>
      );
    case "paragraph":
      return (
        <p key={key} className="mt-3 leading-relaxed text-foreground/85">
          {block.text}
        </p>
      );
    case "quote":
      return (
        <blockquote key={key} className="my-6 border-l-2 border-primary/60 pl-4">
          <p className="text-lg italic leading-relaxed text-foreground/90">“{block.text}”</p>
          {block.author && (
            <footer className="mt-2 text-xs uppercase tracking-wider text-primary">
              — {block.author}
            </footer>
          )}
        </blockquote>
      );
    case "image":
      return (
        <figure key={key} className="my-6">
          <MediaPreview
            src={block.src}
            alt={block.caption ?? ""}
            className="max-h-112 w-full rounded-lg"
            mediaClassName="max-h-112 object-cover"
          />
          {block.caption && (
            <figcaption className="mt-2 text-xs text-muted-foreground">{block.caption}</figcaption>
          )}
        </figure>
      );
    case "list":
      return (
        <div key={key} className="mt-5 rounded-lg border border-primary/25 bg-primary/5 p-4">
          {block.title && <p className="font-semibold text-primary">{block.title}</p>}
          <ul className="mt-2 space-y-1.5 text-sm text-foreground/85">
            {block.items.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      );
    case "link":
      return (
        <Link
          key={key}
          to={block.to}
          className="mt-5 inline-flex items-center gap-2 rounded-md border border-primary/50 px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
        >
          {block.label} <ArrowRight className="size-4" />
        </Link>
      );
  }
}

/** Renders one edition from its blocks — the "dynamic" format, no email template involved. */
export function NewsletterArticle({
  newsletter,
  latest,
}: {
  newsletter: Newsletter;
  latest?: boolean;
}) {
  const { t, lang, members } = useStore((store) => ({
    t: store.t,
    lang: store.state.lang,
    members: store.members,
  }));
  const author = members.find((member) => member.id === newsletter.authorId);
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="relative">
        <MediaPreview
          src={newsletter.cover}
          alt={newsletter.title}
          fetchPriority={latest ? "high" : "auto"}
          loading={latest ? "eager" : "lazy"}
          className="h-52 w-full sm:h-72"
        />
        <div className="pointer-events-none absolute inset-0 bg-veil" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {latest && (
              <span className="rounded-full bg-gold px-2.5 py-0.5 font-bold uppercase tracking-wider text-primary-foreground">
                {t("news.latest")}
              </span>
            )}
            <span className="rounded-full border border-primary/50 px-2.5 py-0.5 text-primary">
              {t("news.issue", { n: newsletter.issue })}
            </span>
          </div>
          <h2 className="mt-2 text-2xl font-bold text-gold sm:text-3xl">{newsletter.title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-foreground/85 sm:text-base">
            {newsletter.subtitle}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-3 text-xs text-muted-foreground sm:px-7">
        <span>{fmtDate(newsletter.date, lang)}</span>
        <span className="flex items-center gap-1">
          <Clock className="size-3.5" />
          {t("news.readMinutes", { n: newsletter.readingMinutes })}
        </span>
        {author && (
          <span className="flex items-center gap-1">
            <PenLine className="size-3.5" />
            {t("common.by")} <MemberName member={author} />
          </span>
        )}
      </div>
      <div className="px-4 py-6 sm:px-7 sm:py-8">
        {newsletter.blocks.map((_, i) => (
          <NewsletterBlockArticle key={i} newsletter={newsletter} index={i} />
        ))}
      </div>
    </article>
  );
}

/** Archive tile linking to an older edition. */
export function NewsletterCard({
  newsletter,
  latest = false,
}: {
  newsletter: NewsletterSummary;
  latest?: boolean;
}) {
  const { t, lang } = useStore((store) => ({ t: store.t, lang: store.state.lang }));
  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/60 ${latest ? "sm:flex-row" : ""}`}
    >
      <div className="overflow-hidden">
        <MediaPreview
          src={newsletter.cover}
          alt={newsletter.title}
          className={latest ? "h-48 w-full sm:h-full sm:min-h-64 sm:w-2/5" : "h-36 w-full"}
          mediaClassName="transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <Link
        to="/newsletters/$id"
        params={{ id: newsletter.id }}
        className="flex flex-1 flex-col p-4 sm:p-5"
      >
        <div className="text-xs uppercase tracking-wider text-primary">
          {t("news.issue", { n: newsletter.issue })} · {fmtDate(newsletter.date, lang)}
        </div>
        <h3 className={`${latest ? "text-xl" : ""} mt-1 font-semibold group-hover:text-primary`}>
          {newsletter.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{newsletter.subtitle}</p>
        <span className="mt-3 inline-flex items-center gap-1 text-sm text-primary">
          {t("news.read")} <ArrowRight className="size-4" />
        </span>
      </Link>
    </article>
  );
}
