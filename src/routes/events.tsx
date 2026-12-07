import { needsEventResponse } from "@/lib/events";
import type { EventItem } from "@/data/types";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Check, Clock, Lock, Star, Users } from "lucide-react";
import { toast } from "sonner";
import { usePublicDataStore } from "@/lib/store/public/public-data-store";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { PageHeader, SectionTitle } from "@/components/mh/layout/ui";
import { UpcomingEventCard } from "@/components/mh/events/event-display-cards";
import { EventHistoryList } from "@/components/mh/events/event-history-list";
import { EventCalendarPanel } from "@/components/mh/events/event-calendar-panel";
import { useEventRsvp } from "@/components/mh/events/use-event-rsvp";
import { useEventLiveRefresh } from "@/components/mh/events/use-event-live-refresh";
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
  useEventLiveRefresh(role, update);
  const { pending, setRsvp } = useEventRsvp({
    accountId,
    applyRsvp,
    update,
    refreshNotificationCounts,
    confirm,
    t,
  });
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
            {visibleEvents.map((event) => (
              <UpcomingEventCard
                key={event.id}
                event={event}
                lang={lang}
                accountId={accountId}
                role={role}
                isPremium={isPremium}
                saving={event.id in pending}
                response={(event.id in pending ? pending[event.id] : event.rsvp) ?? null}
                t={t}
                onRsvp={(selected, choice) => void setRsvp(selected, choice)}
                onEdit={setEditingEvent}
              />
            ))}
          </div>
          <SectionTitle>{t("events.history")}</SectionTitle>
          <EventHistoryList events={visibleHistory} lang={lang} role={role} t={t} />
        </section>
        <EventCalendarPanel
          eventDays={eventDays}
          month={calendarMonth}
          setMonth={setCalendarMonth}
          day={day}
          setDay={setDay}
          t={t}
        />
      </div>
      <EventEditDialog
        event={editingEvent}
        onClose={() => setEditingEvent(null)}
        onSaved={() => void refresh()}
      />
    </div>
  );
}
