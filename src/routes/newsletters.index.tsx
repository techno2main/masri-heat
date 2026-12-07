import { createFileRoute } from "@tanstack/react-router";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { PageHeader, SectionTitle } from "@/components/mh/ui";
import {
  NewsletterArticle,
  NewsletterCard,
  NewsletterSubscription,
} from "@/components/mh/newsletter";

export const Route = createFileRoute("/newsletters/")({
  head: () =>
    pageHead(
      "The Papyrus",
      "The MASRI HEAT newsletter: read the latest edition and browse the full archive.",
    ),
  component: Newsletters,
});

function Newsletters() {
  const { t, state } = useStore((store) => ({
    t: store.t,
    state: {
      newsletters: store.state.newsletters,
      newsletterSubscribers: store.state.newsletterSubscribers,
    },
  }));
  const [latest, ...archive] = state.newsletters;
  return (
    <div className="w-full">
      <PageHeader title={t("news.title")} subtitle={t("news.subtitle")} />
      <NewsletterSubscription />
      {latest && (
        <section className="mt-8">
          <SectionTitle
            action={
              <span className="text-xs uppercase tracking-[0.2em] text-primary">
                {t("news.latest")}
              </span>
            }
          >
            {t("news.latestEdition")}
          </SectionTitle>
          <NewsletterArticle newsletter={latest} latest />
        </section>
      )}
      <section className="mt-10">
        <SectionTitle
          action={
            <span className="text-sm text-muted-foreground">
              {t("news.readers", { n: state.newsletterSubscribers })}
            </span>
          }
        >
          {t("news.archive")}
        </SectionTitle>
        {archive.length === 0 ? (
          <p className="text-muted-foreground">{t("common.empty")}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {archive.map((n) => (
              <NewsletterCard key={n.id} newsletter={n} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
