import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Clock, Lock, Star, Users } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDateTime, pageHead } from "@/lib/format";
import { PageHeader, SectionTitle } from "@/components/mh/ui";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/confirmation-context";

export const Route = createFileRoute("/events")({
  head: () => pageHead("Events", "TikTok LIVEs, premieres and community events of MASRI HEAT."),
  component: Events,
});

function Events() {
  const { t, state, refresh, isPremium } = useStore();
  const confirm = useConfirmAction();
  const [day, setDay] = useState<Date | undefined>(undefined);
  const eventDays = state.events.map((e) => new Date(e.date));
  const sameDay = (a: Date, b: Date) =>
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate();
  const list = [...state.events]
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter(
      (e) =>
        !day ||
        sameDay(
          new Date(e.date),
          new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())),
        ),
    );
  const setRsvp = async (id: string, v: "going" | "interested") => {
    if (!(await confirm())) return;
    const request =
      state.rsvp[id] === v
        ? api.delete(`/events/${id}/rsvp`)
        : api.put(`/events/${id}/rsvp`, { status: v });
    void request
      .then(() => refresh())
      .then(() => toast.success(t("events.rsvpSaved")))
      .catch((error: unknown) => toast.error(apiErrorText(t, error)));
  };
  return (
    <div>
      <PageHeader title={t("events.title")} subtitle={t("events.subtitle")} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
        <section>
          <SectionTitle
            action={
              day && (
                <Button variant="ghost" size="sm" onClick={() => setDay(undefined)}>
                  {t("common.all")}
                </Button>
              )
            }
          >
            {t("events.upcoming")}
          </SectionTitle>
          <div className="space-y-4">
            {list.length === 0 && <p className="text-muted-foreground">{t("common.empty")}</p>}
            {list.map((e) => {
              const locked = e.premiumOnly && !isPremium;
              const r = state.rsvp[e.id];
              return (
                <article
                  key={e.id}
                  className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-[14rem_minmax(0,1fr)]"
                >
                  <img
                    src={e.image}
                    alt=""
                    loading="lazy"
                    className="h-40 w-full object-cover sm:h-full"
                  />
                  <div className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 font-semibold text-accent">
                        {t(`events.kind.${e.kind}`)}
                      </span>
                      {e.premiumOnly && (
                        <span className="rounded-full border border-primary/50 px-2 py-0.5 text-primary">
                          {t("events.premiumOnly")}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-lg font-semibold">{e.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{e.description}</p>
                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {fmtDateTime(e.date, state.lang)} ·{" "}
                        {t("common.minutes", { n: e.durationMin })}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="size-3.5" />
                        {t("events.attendees", { n: e.attendees })}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {locked ? (
                        <Button asChild variant="outline" size="sm">
                          <Link to="/membership">
                            <Lock /> {t("common.locked")}
                          </Link>
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            onClick={() => setRsvp(e.id, "going")}
                            className={cn(r === "going" ? "bg-gold" : "")}
                            variant={r === "going" ? "default" : "outline"}
                            aria-pressed={r === "going"}
                          >
                            <Check /> {r === "going" ? t("events.going") : t("events.join")}
                          </Button>
                          <Button
                            size="sm"
                            variant={r === "interested" ? "secondary" : "ghost"}
                            onClick={() => setRsvp(e.id, "interested")}
                            aria-pressed={r === "interested"}
                          >
                            <Star
                              className={cn(r === "interested" && "fill-current text-primary")}
                            />{" "}
                            {t("events.maybe")}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        <aside>
          <SectionTitle>{t("events.calendar")}</SectionTitle>
          <div className="rounded-xl border border-border bg-card p-2">
            <Calendar
              mode="single"
              selected={day}
              onSelect={setDay}
              defaultMonth={new Date(2026, 11, 1)}
              modifiers={{ event: eventDays }}
              modifiersClassNames={{
                event: "font-bold text-primary underline decoration-primary underline-offset-4",
              }}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
