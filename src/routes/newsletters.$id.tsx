import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { PageHeader } from "@/components/mh/layout/ui";
import { NewsletterArticle, NewsletterSubscription } from "@/components/mh/newsletter/index";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/newsletters/$id")({
  head: () => pageHead("The Papyrus", "The MASRI HEAT newsletter archive."),
  component: NewsletterEdition,
});

function NewsletterEdition() {
  const { id } = Route.useParams();
  const { t, state, loadNewsletter } = useStore((store) => ({
    t: store.t,
    state: {
      newsletters: store.state.newsletters,
      newsletterDetails: store.state.newsletterDetails,
    },
    loadNewsletter: store.loadNewsletter,
  }));
  const index = state.newsletters.findIndex((n) => n.id === id);
  const newsletter = state.newsletterDetails[id];
  const [detailError, setDetailError] = useState(false);
  useEffect(() => {
    let active = true;
    setDetailError(false);
    void loadNewsletter(id).catch(() => {
      if (active) setDetailError(true);
    });
    return () => {
      active = false;
    };
  }, [id, loadNewsletter]);

  if (index < 0 || detailError) {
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
  if (!newsletter)
    return <p className="mx-auto max-w-3xl py-10 text-muted-foreground">{t("common.loading")}</p>;

  // Editions are newest first: index - 1 is newer and index + 1 is older.
  const newer = index > 0 ? state.newsletters[index - 1] : undefined;
  const older = index < state.newsletters.length - 1 ? state.newsletters[index + 1] : undefined;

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
    </div>
  );
}
