import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { EventItem } from "@/data/types";
import { useStore } from "@/lib/store-context";
import { EventDateTimeField } from "@/components/mh/events/event-date-time-field";
import { api, apiErrorText } from "@/lib/api/client";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function EventEditDialog({
  event,
  readOnly = false,
  onClose,
  onSaved,
}: {
  event: EventItem | null;
  readOnly?: boolean;
  onClose: () => void;
  onSaved: (event: EventItem) => void;
}) {
  const t = useStore((store) => store.t);
  const confirm = useConfirmAction();
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [date, setDate] = useState(event ? toLocalDateTimeInput(event.date) : "");
  useEffect(() => {
    setTitle(event?.title ?? "");
    setDescription(event?.description ?? "");
    setDate(event ? toLocalDateTimeInput(event.date) : "");
  }, [event]);
  if (!event) return null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {readOnly ? t("events.eventDetails") : t("admin.editEvent")}: {event.title}
          </DialogTitle>
        </DialogHeader>
        {readOnly && <p className="text-sm text-muted-foreground">{t("events.eventReadOnly")}</p>}
        <form
          className="grid gap-4"
          onSubmit={async (submission) => {
            submission.preventDefault();
            if (readOnly || !title.trim() || !date || !(await confirm())) return;
            try {
              const saved = await api.patch<EventItem>(`/events/${event.id}`, {
                title: title.trim(),
                description,
                startsAt: new Date(date).toISOString(),
              });
              toast.success(t("admin.saved"));
              onSaved(saved);
              onClose();
            } catch (error) {
              toast.error(apiErrorText(t, error));
            }
          }}
        >
          <div>
            <Label htmlFor="event-edit-title">{t("admin.eventTitle")}</Label>
            <Input
              id="event-edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={readOnly}
              required
            />
          </div>
          <EventDateTimeField
            label={t("admin.eventDate")}
            value={date}
            onChange={setDate}
            disabled={readOnly}
          />
          <div>
            <Label htmlFor="event-edit-description">{t("admin.eventDescription")}</Label>
            <Textarea
              id="event-edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={readOnly}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            {!readOnly && <Button type="submit">{t("admin.saveChanges")}</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function toLocalDateTimeInput(value: string) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
