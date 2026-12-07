import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { TranslationKey } from "@/i18n/en";
import { useStore } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

const CHOICES = [
  ["wall", "nav.wall"],
  ["ellene", "nav.ellene"],
  ["newsletters", "nav.newsletters"],
  ["members", "nav.members"],
  ["events", "nav.events"],
  ["gallery", "nav.gallery"],
  ["shop", "nav.shop"],
  ["oracle", "nav.oracle"],
  ["membership", "nav.membership"],
] as const;

export function HomeShortcutsPanel({
  initialTabs,
  onSave,
}: {
  initialTabs: string[];
  onSave: (tabs: string[]) => Promise<void>;
}) {
  const t = useStore((store) => store.t);
  const [tabs, setTabs] = useState(initialTabs);
  const [saving, setSaving] = useState(false);
  useEffect(() => setTabs(initialTabs), [initialTabs]);
  const move = (id: string, direction: -1 | 1) =>
    setTabs((current) => {
      const from = current.indexOf(id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(from, 1);
      if (item) next.splice(to, 0, item);
      return next;
    });
  const save = async () => {
    setSaving(true);
    try {
      await onSave(tabs);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-gold">{t("admin.homeTabs")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("admin.homeTabsHelp")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {CHOICES.map(([id, label]) => {
          const index = tabs.indexOf(id);
          const selected = index >= 0;
          return (
            <div
              key={id}
              className="flex min-w-0 items-center gap-2 rounded-lg border border-border p-3"
            >
              <label className="flex min-w-0 flex-1 items-center gap-2">
                <Checkbox
                  checked={selected}
                  disabled={!selected && tabs.length >= 5}
                  onCheckedChange={(checked) =>
                    setTabs((current) =>
                      checked
                        ? current.length < 5
                          ? [...current, id]
                          : current
                        : current.filter((tab) => tab !== id),
                    )
                  }
                  aria-label={t(label)}
                />
                <span className="min-w-0 flex-1 truncate font-medium">{t(label)}</span>
              </label>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  disabled={!selected || index === 0}
                  aria-label={t("admin.homeTabMoveUp")}
                  onClick={() => move(id, -1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  disabled={!selected || index === tabs.length - 1}
                  aria-label={t("admin.homeTabMoveDown")}
                  onClick={() => move(id, 1)}
                >
                  <ArrowDown />
                </Button>
                <span className="w-12 text-right text-xs text-muted-foreground">
                  {selected ? t("admin.homeTabShown") : t("admin.homeTabHidden")}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-end">
        <Button type="button" disabled={saving} onClick={() => void save()}>
          {t("admin.saveHomeTabs")}
        </Button>
      </div>
    </section>
  );
}
