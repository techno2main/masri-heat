import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { NewsletterSummary } from "@/data/types";
import { fmtDate } from "@/lib/format";
import { useStore } from "@/lib/store-context";
import { MediaPreview } from "@/components/mh/media/media-preview";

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
