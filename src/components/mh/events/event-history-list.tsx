import type { EventItem } from "@/data/types";
import type { Role } from "@/config/app";
import type { StoreContextValue } from "@/lib/store-context";
import { fmtDateTime } from "@/lib/format";
import { MediaPreview } from "@/components/mh/media/media-preview";

export function EventHistoryList({
  events,
  lang,
  role,
  t,
}: {
  events: EventItem[];
  lang: string;
  role: Role;
  t: StoreContextValue["t"];
}) {
  if (!events.length) return <p className="text-muted-foreground">{t("events.noHistory")}</p>;
  return (
    <div className="space-y-4">
      {events.map((event) => (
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
            <p className="mt-2 text-xs text-muted-foreground">{fmtDateTime(event.date, lang)}</p>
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
  );
}
