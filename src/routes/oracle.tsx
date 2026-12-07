import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { usePublicDataStore } from "@/lib/store/public/public-data-store";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDate, pageHead } from "@/lib/format";
import type { Poll } from "@/data/types";
import { PageHeader, SectionTitle } from "@/components/mh/layout/ui";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";

export const Route = createFileRoute("/oracle")({
  head: () =>
    pageHead("The Sphinx", "Community polls: vote and shape what comes next in MASRI HEAT."),
  component: Oracle,
});

function PollCard({ poll }: { poll: Poll }) {
  const { t, lang, voted, refresh } = usePublicDataStore((store) => ({
    t: store.t,
    lang: store.lang,
    voted: store.state.votes[poll.id],
    refresh: store.refresh,
  }));
  const confirm = useConfirmAction();
  const total = poll.options.reduce((a, o) => a + o.votes, 0);
  const showResults = !!voted || !!poll.closed;
  const vote = async (optId: string) => {
    if (voted || poll.closed) return;
    if (!(await confirm())) return;
    void api
      .post(`/polls/${poll.id}/votes`, { optionId: optId })
      .then(() => refresh())
      .then(() => toast.success(t("oracle.voted")))
      .catch((error: unknown) => toast.error(apiErrorText(t, error)));
  };
  return (
    <article
      id={`poll-${poll.id}`}
      className="rounded-xl border border-border bg-card p-5 transition-shadow"
    >
      <h3 className="text-lg font-semibold">{poll.question}</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        {poll.closed
          ? t("oracle.closed", { date: fmtDate(poll.closesAt, lang) })
          : t("oracle.closes", { date: fmtDate(poll.closesAt, lang) })}{" "}
        · {t("oracle.votes", { n: total })}
      </p>
      <div className="mt-4 space-y-2">
        {poll.options.map((o) => {
          const pct = total ? Math.round((o.votes / total) * 100) : 0;
          return (
            <button
              key={o.id}
              onClick={() => vote(o.id)}
              disabled={showResults}
              className={cn(
                "relative w-full overflow-hidden rounded-lg border px-4 py-2.5 text-left text-sm transition-colors",
                voted === o.id ? "border-primary" : "border-border",
                !showResults && "hover:border-primary/60",
              )}
            >
              {showResults && (
                <span
                  className="absolute inset-y-0 left-0 bg-primary/20"
                  style={{ width: `${pct}%` }}
                />
              )}
              <span className="relative flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  {voted === o.id && <Check className="size-4 text-primary" />}
                  {o.label}
                </span>
                {showResults && <span className="font-semibold text-primary">{pct}%</span>}
              </span>
            </button>
          );
        })}
      </div>
      {voted && (
        <p className="mt-3 text-xs text-primary">
          {t("oracle.yourVote")}: {poll.options.find((o) => o.id === voted)?.label}
        </p>
      )}
    </article>
  );
}

function Oracle() {
  const { t, polls } = usePublicDataStore((store) => ({ t: store.t, polls: store.state.polls }));
  return (
    <div className="w-full">
      <PageHeader title={t("oracle.title")} subtitle={t("oracle.subtitle")} />
      <SectionTitle>{t("oracle.active")}</SectionTitle>
      <div className="mb-10 space-y-4">
        {polls
          .filter((p) => !p.closed)
          .map((p) => (
            <PollCard key={p.id} poll={p} />
          ))}
      </div>
      <SectionTitle>{t("oracle.past")}</SectionTitle>
      <div className="space-y-4 opacity-90">
        {polls
          .filter((p) => p.closed)
          .map((p) => (
            <PollCard key={p.id} poll={p} />
          ))}
      </div>
    </div>
  );
}
