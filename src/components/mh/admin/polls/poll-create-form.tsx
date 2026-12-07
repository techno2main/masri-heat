import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type PollDraft = { question: string; options: string };

export function PollCreateForm({ onSubmit }: { onSubmit: (draft: PollDraft) => Promise<boolean> }) {
  const t = useStore((store) => store.t);
  const [draft, setDraft] = useState<PollDraft>({ question: "", options: "" });
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      !draft.question.trim() ||
      draft.options.split("\n").filter((line) => line.trim()).length < 2 ||
      saving
    )
      return;
    setSaving(true);
    try {
      if (await onSubmit(draft)) setDraft({ question: "", options: "" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="mb-6 space-y-3 rounded-xl border border-border bg-card p-4"
      onSubmit={(event) => void submit(event)}
    >
      <div>
        <Label htmlFor="pq">Question</Label>
        <Input
          id="pq"
          value={draft.question}
          onChange={(event) =>
            setDraft((current) => ({ ...current, question: event.target.value }))
          }
        />
      </div>
      <div>
        <Label htmlFor="po">Options (1 / line)</Label>
        <Textarea
          id="po"
          value={draft.options}
          onChange={(event) => setDraft((current) => ({ ...current, options: event.target.value }))}
        />
      </div>
      <Button type="submit" disabled={saving} className="bg-gold">
        {t("admin.newPoll")}
      </Button>
    </form>
  );
}
