import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store-context";
import { EventDateTimeField } from "@/components/mh/events/event-date-time-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type EventDraft = { title: string; date: string; description: string };

export function EventCreateForm({
  onSubmit,
}: {
  onSubmit: (draft: EventDraft) => Promise<boolean>;
}) {
  const t = useStore((store) => store.t);
  const [draft, setDraft] = useState<EventDraft>({ title: "", date: "", description: "" });
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.title.trim() || !draft.date || saving) return;
    setSaving(true);
    try {
      if (await onSubmit(draft)) setDraft({ title: "", date: "", description: "" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="mb-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
      onSubmit={(event) => void submit(event)}
    >
      <div>
        <Label htmlFor="evt">Title</Label>
        <Input
          id="evt"
          value={draft.title}
          onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
        />
      </div>
      <EventDateTimeField
        label={t("admin.eventDate")}
        value={draft.date}
        onChange={(date) => setDraft((current) => ({ ...current, date }))}
      />
      <div className="sm:col-span-2">
        <Label htmlFor="evdesc">Description</Label>
        <Textarea
          id="evdesc"
          value={draft.description}
          onChange={(event) =>
            setDraft((current) => ({ ...current, description: event.target.value }))
          }
        />
      </div>
      <Button type="submit" disabled={saving} className="bg-gold sm:w-fit">
        {t("admin.newEvent")}
      </Button>
    </form>
  );
}
