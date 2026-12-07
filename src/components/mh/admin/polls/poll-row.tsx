import { memo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { Poll } from "@/data/types";
import { useStore } from "@/lib/store-context";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { api, apiErrorText } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

function PollRow({
  poll,
  onUpdated,
  onDeleted,
}: {
  poll: Poll;
  onUpdated: (poll: Poll) => void;
  onDeleted: (id: string) => void;
}) {
  const t = useStore((store) => store.t);
  const confirm = useConfirmAction();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Poll>(poll);
  const [saving, setSaving] = useState(false);
  const voteCount = poll.options.reduce((total, option) => total + option.votes, 0);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.question.trim() || !draft.closesAt || saving) return;
    if (voteCount === 0 && draft.options.filter((option) => option.label.trim()).length < 2) {
      toast.error(t("error.validation"));
      return;
    }
    if (!(await confirm())) return;
    const body: { question: string; closesAt: string; options?: { label: string }[] } = {
      question: draft.question,
      closesAt: new Date(draft.closesAt).toISOString(),
    };
    if (voteCount === 0)
      body.options = draft.options
        .map((option) => option.label.trim())
        .filter(Boolean)
        .map((label) => ({ label }));
    setSaving(true);
    try {
      const saved = await api.patch<Poll>(`/polls/${poll.id}`, body);
      onUpdated(saved);
      setDraft(saved);
      setEditing(false);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSaving(false);
    }
  };
  const close = async () => {
    if (!(await confirm())) return;
    try {
      onUpdated(await api.patch<Poll>(`/polls/${poll.id}`, { closed: true }));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };
  const remove = async () => {
    if (!(await confirm({ description: t("admin.confirmDeletePoll"), destructive: true }))) return;
    try {
      await api.delete(`/polls/${poll.id}`);
      onDeleted(poll.id);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };

  if (editing)
    return (
      <li className="rounded-lg border border-border px-4 py-3 text-sm">
        <form className="grid gap-3" onSubmit={(event) => void save(event)}>
          <Input
            aria-label={t("admin.pollQuestion")}
            value={draft.question}
            onChange={(event) =>
              setDraft((current) => ({ ...current, question: event.target.value }))
            }
          />
          <Input
            aria-label={t("admin.pollClosesAt")}
            type="datetime-local"
            value={toLocalDateTimeInput(draft.closesAt)}
            onChange={(event) =>
              setDraft((current) => ({ ...current, closesAt: event.target.value }))
            }
          />
          {voteCount === 0 ? (
            <Textarea
              aria-label={t("admin.pollOptionsEdit")}
              value={draft.options.map((option) => option.label).join("\n")}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  options: event.target.value.split("\n").map((label, index) => ({
                    id: String.fromCharCode(97 + index),
                    label,
                    votes: 0,
                  })),
                }))
              }
            />
          ) : (
            <p className="text-muted-foreground">
              {t("admin.pollOptionsLocked", { count: voteCount })}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {t("admin.saveChanges")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setDraft(poll);
                setEditing(false);
              }}
            >
              {t("admin.cancelEdit")}
            </Button>
          </div>
        </form>
      </li>
    );

  return (
    <li className="rounded-lg border border-border px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="font-medium">{poll.question}</span>
          <span className="ml-2 text-muted-foreground">
            {poll.closed ? t("admin.pollClosed") : t("admin.pollOpen")}
          </span>
          <span className="ml-2 text-muted-foreground">
            {t("admin.pollVoteCount", { count: voteCount })}
          </span>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setDraft(poll);
              setEditing(true);
            }}
          >
            {t("admin.edit")}
          </Button>
          {!poll.closed && (
            <Button size="sm" variant="outline" onClick={() => void close()}>
              {t("admin.closePoll")}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            onClick={() => void remove()}
          >
            {t("admin.deletePoll")}
          </Button>
        </div>
      </div>
    </li>
  );
}

function toLocalDateTimeInput(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default memo(PollRow);
