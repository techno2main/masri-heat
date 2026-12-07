import { memo } from "react";
import { fmtDateTime } from "@/lib/format";
import { useStore } from "@/lib/store-context";
import type { EventItem } from "@/data/types";
import { Button } from "@/components/ui/button";

type Props = {
  event: EventItem;
  onEdit: (event: EventItem) => void;
  onCancel: (event: EventItem) => void;
};

function EventRow({ event, onEdit, onCancel }: Props) {
  const { t, lang } = useStore((store) => ({ t: store.t, lang: store.state.lang }));
  const upcoming =
    Date.parse(event.date) > Date.now() &&
    event.status !== "completed" &&
    event.status !== "cancelled";
  return (
    <li className="rounded-lg border border-border px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="font-medium">{event.title}</span>
          <span className="ml-2 text-muted-foreground">{fmtDateTime(event.date, lang)}</span>
          <span className="ml-2 text-muted-foreground">
            {t("admin.eventRsvpCount", { count: event.attendees })}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => onEdit(event)}>
            {upcoming ? t("admin.edit") : t("events.eventDetails")}
          </Button>
          {upcoming && (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={() => onCancel(event)}
            >
              {t("admin.cancelEvent")}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

export default memo(EventRow);
