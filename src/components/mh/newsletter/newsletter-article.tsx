import { Clock, PenLine } from "lucide-react";
import type { Newsletter } from "@/data/types";
import { fmtDate } from "@/lib/format";
import { useStore } from "@/lib/store-context";
import { MemberName } from "@/components/mh/layout/ui";
import { MediaPreview } from "@/components/mh/media/media-preview";

import { NewsletterBlockArticle } from "./newsletter-block";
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
