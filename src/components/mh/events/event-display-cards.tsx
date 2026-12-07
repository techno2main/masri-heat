import { Link } from "@tanstack/react-router";
import { Check, Clock, Lock, Star, Users } from "lucide-react";
import type { EventItem } from "@/data/types";
import type { Role } from "@/config/app";
import type { StoreContextValue } from "@/lib/store-context";
import { needsEventResponse } from "@/lib/events";
import { fmtDateTime } from "@/lib/format";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function UpcomingEventCard({
  event,
  lang,
  accountId,
  role,
  isPremium,
  saving,
  response,
  t,
  onRsvp,
  onEdit,
}: {
  event: EventItem;
  lang: string;
  accountId: string | null;
  role: Role;
  isPremium: boolean;
  saving: boolean;
  response: "going" | "interested" | null;
  t: StoreContextValue["t"];
  onRsvp: (event: EventItem, choice: "going" | "interested") => void;
  onEdit: (event: EventItem) => void;
}) {
  const locked = event.premiumOnly && !isPremium;
  const creator = event.createdBy === accountId;
  return (
    <article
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
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-accent/15 px-2 py-0.5 font-semibold text-accent">
            {t(`events.kind.${event.kind}`)}
          </span>
          {!creator && needsEventResponse(event, isPremium) && (
            <span>{t("events.awaitingResponse")}</span>
          )}
          {event.premiumOnly && (
            <span className="rounded-full border border-primary/50 px-2 py-0.5 text-primary">
              {t("events.premiumOnly")}
            </span>
          )}
        </div>
        <h3 className="mt-2 text-lg font-semibold">{event.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{event.description}</p>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" />
            {fmtDateTime(event.date, lang)} · {t("common.minutes", { n: event.durationMin })}
          </span>
          <span className="flex items-center gap-1">
            <Users className="size-3.5" />
            {t("events.attendees", { n: event.attendees })}
          </span>
        </div>
        {creator && (role === "admin" || role === "ellene") ? (
          <div
            className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground"
            aria-live="polite"
          >
            <span>{t("events.goingCount", { n: event.attendees })}</span>
            <span>{t("events.interestedCount", { n: event.interested ?? 0 })}</span>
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
                  onClick={() => onRsvp(event, "going")}
                  className={cn(response === "going" ? "bg-gold" : "")}
                  variant={response === "going" ? "default" : "outline"}
                  aria-pressed={response === "going"}
                >
                  <Check /> {response === "going" ? t("events.going") : t("events.join")}
                </Button>
                <Button
                  size="sm"
                  variant={response === "interested" ? "secondary" : "ghost"}
                  disabled={saving}
                  onClick={() => onRsvp(event, "interested")}
                  aria-pressed={response === "interested"}
                >
                  <Star className={cn(response === "interested" && "fill-current text-primary")} />{" "}
                  {t("events.maybe")}
                </Button>
              </>
            )}
          </div>
        )}
        {(role === "admin" || role === "ellene") && (
          <Button className="mt-3" size="sm" variant="outline" onClick={() => onEdit(event)}>
            {t("admin.edit")}
          </Button>
        )}
      </div>
    </article>
  );
}
