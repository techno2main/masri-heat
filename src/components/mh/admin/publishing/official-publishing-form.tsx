import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type OfficialDraft = { title: string; body: string };

export function OfficialPublishingForm({
  onSubmit,
}: {
  onSubmit: (draft: OfficialDraft) => Promise<boolean>;
}) {
  const t = useStore((store) => store.t);
  const [draft, setDraft] = useState<OfficialDraft>({ title: "", body: "" });
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.title.trim() || !draft.body.trim() || saving) return;
    setSaving(true);
    try {
      if (await onSubmit(draft)) setDraft({ title: "", body: "" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="space-y-3 rounded-xl border border-primary/40 bg-card p-4"
      onSubmit={(event) => void submit(event)}
    >
      <div>
        <Label htmlFor="ot">Title</Label>
        <Input
          id="ot"
          value={draft.title}
          onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="ob">Message</Label>
        <Textarea
          id="ob"
          value={draft.body}
          onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
        />
      </div>
      <Button type="submit" disabled={saving} className="bg-gold">
        {t("admin.publishOfficial")}
      </Button>
    </form>
  );
}
