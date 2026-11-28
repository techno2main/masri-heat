import { createFileRoute } from "@tanstack/react-router";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { NEWSLETTERS } from "@/data/mock";
import { PageHeader, SectionTitle } from "@/components/mh/ui";
import {
  NewsletterArticle,
  NewsletterCard,
  NewsletterSubscription,
} from "@/components/mh/newsletter";

export const Route = createFileRoute("/newsletters/")({
  head: () =>
    pageHead(
      "Papyrus",
      "The MASRI HEAT newsletter: read the latest edition and browse the full archive.",
    ),
  component: Newsletters,
});

function Newsletters() {
  const { t, state } = useStore();
  const [latest, ...archive] = NEWSLETTERS;
  return (
    <div className="mx-auto max-w-4xl">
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
              {t("news.readers", { n: state.newsletterSubscribed.length })}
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
      <p className="mt-8 text-xs text-muted-foreground">{t("news.demo")}</p>
    </div>
  );
}
