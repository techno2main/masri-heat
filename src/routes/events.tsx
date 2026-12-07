import { needsEventResponse } from "@/lib/events";
import type { EventItem } from "@/data/types";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock, Lock, Star, Users } from "lucide-react";
import { toast } from "sonner";
import { usePublicDataStore } from "@/lib/store/public/public-data-store";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDateTime, pageHead } from "@/lib/format";
import { PageHeader, SectionTitle } from "@/components/mh/layout/ui";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { EventEditDialog } from "@/components/mh/events/event-edit-dialog";
import { MediaPreview } from "@/components/mh/media/media-preview";

export const Route = createFileRoute("/events")({
  validateSearch: (search: Record<string, unknown>) =>
    typeof search["missing"] === "string" ? { missing: search["missing"] } : {},
  head: () =>
    pageHead("The Calendar", "TikTok LIVEs, premieres and community events of MASRI HEAT."),
  component: Events,
});

function Events() {
  const {
    t,
    events,
    accountId,
    lang,
    applyRsvp,
    isPremium,
    role,
    update,
    refresh,
    refreshNotificationCounts,
  } = usePublicDataStore((store) => ({
    t: store.t,
    events: store.state.events,
    accountId: store.state.accountId,
    lang: store.lang,
    applyRsvp: store.applyRsvp,
    isPremium: store.isPremium,
    role: store.role,
    update: store.update,
    refresh: store.refresh,
    refreshNotificationCounts: store.refreshNotificationCounts,
  }));
  const search = Route.useSearch();
  const confirm = useConfirmAction();
  const now = Date.now();
  const [day, setDay] = useState<Date | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const eventDays = useMemo(
    () =>
      events.map((e) => {
        const date = new Date(e.date);
        return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
      }),
    [events],
  );
  const sameDay = (a: Date, b: Date) =>
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate();
  const upcoming = useMemo(
    () =>
      [...events]
        .filter(
          (event) =>
            event.status !== "completed" &&
            event.status !== "cancelled" &&
            Date.parse(event.date) >= now,
        )
        .sort((a, b) => a.date.localeCompare(b.date))
        .filter(
          (e) =>
            !day ||
            sameDay(
              new Date(e.date),
              new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())),
            ),
        ),
    [events, now, day],
  );
  const history = useMemo(
    () =>
      [...events]
        .filter(
          (event) =>
            event.status === "completed" ||
            event.status === "cancelled" ||
            Date.parse(event.date) < now,
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [events, now],
  );
  const visibleHistory = useMemo(
    () =>
      day
        ? history.filter((event) =>
            sameDay(
              new Date(event.date),
              new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())),
            ),
          )
        : history,
    [day, history],
  );
  const visibleEvents = upcoming;
  useEffect(() => {
    if (role !== "admin" && role !== "ellene") return;
    let active = true;
    let running = false;
    const timer = window.setInterval(() => {
      if (running) return;
      running = true;
      void api
        .getPage<EventItem>("/events?per_page=50")
        .then((response) => {
          if (!active) return;
          const latestById = new Map(response.data.map((event) => [event.id, event]));
          update((current) => ({
            ...current,
            events: current.events.map((event) => {
              const latest = latestById.get(event.id);
              return latest
                ? {
                    ...event,
                    attendees: latest.attendees,
                    interested: latest.interested ?? 0,
                    rsvp: latest.rsvp ?? null,
                  }
                : event;
            }),
          }));
        })
        .catch(() => undefined)
        .finally(() => {
          running = false;
        });
    }, 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [role, update]);
  const inFlight = useRef(new Set<string>());
  const [pending, setPending] = useState<Record<string, "going" | "interested" | null>>({});
  const setRsvp = async (event: EventItem, choice: "going" | "interested") => {
    const { id } = event;
    if (inFlight.current.has(id) || !accountId) return;
    inFlight.current.add(id);
    let optimisticCountDelta = 0;
    let optimisticCountUpdated = false;
    try {
      if (!(await confirm())) return;
      const next = event.rsvp === choice ? null : choice;
      optimisticCountDelta = !event.rsvp && next ? -1 : event.rsvp && !next ? 1 : 0;
      setPending((current) => ({ ...current, [id]: next }));
      if (optimisticCountDelta !== 0) {
        update((current) => ({
          ...current,
          sectionCounts: {
            ...current.sectionCounts,
            "/events": Math.max(
              0,
              Number(current.sectionCounts["/events"] ?? 0) + optimisticCountDelta,
            ),
          },
        }));
        optimisticCountUpdated = true;
      }
      type Reply = { status: "going" | "interested" | null; attendees: number };
      const path = `/events/${id}/rsvp`;
      const saved = next
        ? await api.put<Reply>(path, { status: next })
        : await api.delete<Reply>(path);
      applyRsvp(accountId, id, { rsvp: saved.status, attendees: saved.attendees });
      void refreshNotificationCounts().catch(() => undefined);
      toast.success(t("events.rsvpSaved"));
    } catch (error) {
      if (optimisticCountUpdated) {
        update((current) => ({
          ...current,
          sectionCounts: {
            ...current.sectionCounts,
            "/events": Math.max(
              0,
              Number(current.sectionCounts["/events"] ?? 0) - optimisticCountDelta,
            ),
          },
        }));
      }
      toast.error(apiErrorText(t, error));
    } finally {
      inFlight.current.delete(id);
      setPending((current) => {
        const result = { ...current };
        delete result[id];
        return result;
      });
    }
  };
  return (
    <div>
      <PageHeader title={t("events.title")} subtitle={t("events.subtitle")} />
      {search.missing === "1" && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/40 bg-primary/10 p-4 text-sm"
        >
          {t("events.eventUnavailable")}
        </p>
      )}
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
            {visibleEvents.length === 0 && (
              <p className="text-muted-foreground">{t("common.empty")}</p>
            )}
            {visibleEvents.map((e) => {
              const locked = e.premiumOnly && !isPremium;
              const isCreator = e.createdBy === accountId;
              const saving = e.id in pending;
              const r = saving ? pending[e.id] : e.rsvp;
              return (
                <article
                  key={e.id}
                  id={`event-${e.id}`}
                  className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-[14rem_minmax(0,1fr)]"
                >
                  <MediaPreview
                    src={e.image}
                    alt=""
                    className="h-40 w-full sm:h-full"
                    mediaClassName="object-cover"
                  />
                  <div className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 font-semibold text-accent">
                        {t(`events.kind.${e.kind}`)}
                      </span>
                      {!isCreator && needsEventResponse(e, isPremium) && (
                        <span>{t("events.awaitingResponse")}</span>
                      )}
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
                        {fmtDateTime(e.date, lang)} · {t("common.minutes", { n: e.durationMin })}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="size-3.5" />
                        {t("events.attendees", { n: e.attendees })}
                      </span>
                    </div>
                    {isCreator && (role === "admin" || role === "ellene") ? (
                      <div
                        className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground"
                        aria-live="polite"
                      >
                        <span>{t("events.goingCount", { n: e.attendees })}</span>
                        <span>{t("events.interestedCount", { n: e.interested ?? 0 })}</span>
                      </div>
                    ) : (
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
                              disabled={saving}
                              onClick={() => setRsvp(e, "going")}
                              className={cn(r === "going" ? "bg-gold" : "")}
                              variant={r === "going" ? "default" : "outline"}
                              aria-pressed={r === "going"}
                            >
                              <Check /> {r === "going" ? t("events.going") : t("events.join")}
                            </Button>
                            <Button
                              size="sm"
                              variant={r === "interested" ? "secondary" : "ghost"}
                              disabled={saving}
                              onClick={() => setRsvp(e, "interested")}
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
                    )}
                    {(role === "admin" || role === "ellene") && (
                      <Button
                        className="mt-3"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingEvent(e)}
                      >
                        {t("admin.edit")}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <SectionTitle>{t("events.history")}</SectionTitle>
          <div className="space-y-4">
            {visibleHistory.length === 0 && (
              <p className="text-muted-foreground">{t("events.noHistory")}</p>
            )}
            {visibleHistory.map((event) => (
              <article
                key={event.id}
                id={`event-${event.id}`}
                className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-[14rem_minmax(0,1fr)]"
              >
                <MediaPreview
                  src={event.image}
                  alt=""
                  className="h-40 w-full sm:h-full"
                  mediaClassName="object-cover"
                />
                <div className="p-4 sm:p-5">
                  <h3 className="font-semibold">{event.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{event.description}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {fmtDateTime(event.date, lang)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span>{t("events.goingCount", { n: event.attendees })}</span>
                    <span>{t("events.interestedCount", { n: event.interested ?? 0 })}</span>
                    {role !== "ellene" && (
                      <span>
                        {t("events.yourResponse", {
                          response: event.rsvp ? t(`events.${event.rsvp}`) : t("events.noResponse"),
                        })}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
        <aside>
          <SectionTitle>{t("events.calendar")}</SectionTitle>
          <div className="rounded-xl border border-border bg-card p-2">
            <Calendar
              mode="single"
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              selected={day}
              onSelect={(selectedDay) => {
                setDay(selectedDay);
                if (selectedDay) {
                  setCalendarMonth(new Date(selectedDay.getFullYear(), selectedDay.getMonth(), 1));
                }
              }}
              modifiers={{ event: eventDays }}
              modifiersClassNames={{
                event: "font-bold text-primary underline decoration-primary underline-offset-4",
              }}
            />
          </div>
        </aside>
      </div>
      <EventEditDialog
        event={editingEvent}
        onClose={() => setEditingEvent(null)}
        onSaved={() => void refresh()}
      />
    </div>
  );
}
