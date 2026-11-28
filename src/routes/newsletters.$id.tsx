import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { NEWSLETTERS } from "@/data/mock";
import { PageHeader } from "@/components/mh/ui";
import { NewsletterArticle, NewsletterSubscription } from "@/components/mh/newsletter";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/newsletters/$id")({
  head: ({ params }) => {
    const edition = NEWSLETTERS.find((n) => n.id === params.id);
    return edition
      ? pageHead(`Papyrus #${edition.issue} — ${edition.title}`, edition.subtitle)
      : pageHead("Papyrus", "The MASRI HEAT newsletter archive.");
  },
  component: NewsletterEdition,
});

function NewsletterEdition() {
  const { id } = Route.useParams();
  const { t } = useStore();
  const index = NEWSLETTERS.findIndex((n) => n.id === id);
  const newsletter = NEWSLETTERS[index];

  if (!newsletter) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title={t("news.notFound")} />
        <Button asChild variant="outline">
          <Link to="/newsletters">
            <ArrowLeft /> {t("news.back")}
          </Link>
        </Button>
      </div>
    );
  }

  // NEWSLETTERS is newest first: index - 1 is a newer edition, index + 1 an older one.
  const newer = index > 0 ? NEWSLETTERS[index - 1] : undefined;
  const older = index < NEWSLETTERS.length - 1 ? NEWSLETTERS[index + 1] : undefined;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/newsletters"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-4" /> {t("news.back")}
      </Link>
      <NewsletterArticle newsletter={newsletter} latest={index === 0} />
      <NewsletterSubscription className="mt-6" />
      <nav className="mt-8 grid gap-3 sm:grid-cols-2">
        {older ? (
          <Link
            to="/newsletters/$id"
            params={{ id: older.id }}
            className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/60"
          >
            <span className="flex items-center gap-1 text-xs uppercase tracking-wider text-muted-foreground">
              <ArrowLeft className="size-3.5" /> {t("news.previous")}
            </span>
            <span className="mt-1 block font-medium">{older.title}</span>
          </Link>
        ) : (
          <span className="hidden sm:block" />
        )}
        {newer && (
          <Link
            to="/newsletters/$id"
            params={{ id: newer.id }}
            className="rounded-xl border border-border bg-card p-4 text-right transition-colors hover:border-primary/60"
          >
            <span className="flex items-center justify-end gap-1 text-xs uppercase tracking-wider text-muted-foreground">
              {t("news.next")} <ArrowRight className="size-3.5" />
            </span>
            <span className="mt-1 block font-medium">{newer.title}</span>
          </Link>
        )}
      </nav>
      <p className="mt-8 text-xs text-muted-foreground">{t("news.demo")}</p>
    </div>
  );
}
