import type { Dispatch, SetStateAction } from "react";
import { ChevronDown, Check } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { useStore } from "@/lib/store-context";
import type { NotificationRow } from "./notification-types";
import { cn } from "@/lib/utils";
export function NotificationCategoryList({
  categories,
  openCategory,
  setOpenCategory,
  onMarkRead,
  lang,
}: {
  categories: [string, NotificationRow[]][];
  openCategory: string | null;
  setOpenCategory: Dispatch<SetStateAction<string | null>>;
  onMarkRead: (id: string) => void;
  lang: string;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  return (
    <div className="space-y-3">
      {categories.map(([category, items]) => {
        const expanded = openCategory === category;
        const unreadCount = items.filter(
          (item) => item.read === false && "notificationId" in item,
        ).length;
        return (
          <section
            key={category}
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setOpenCategory(expanded ? null : category)}
              className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/30"
            >
              <span className="min-w-0 flex-1 font-semibold">{category}</span>
              <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs text-primary">
                {items.length}
              </span>
              {unreadCount > 0 && (
                <span className="text-xs text-muted-foreground">
                  {t("notif.unreadCount", { n: unreadCount })}
                </span>
              )}
              <ChevronDown
                className={cn("size-4 transition-transform", expanded && "rotate-180")}
              />
            </button>
            {expanded && (
              <ul className="space-y-2 border-t border-border p-3">
                {items.map((item) => {
                  const url = new URL(item.link, window.location.origin);
                  const Icon = item.Icon;
                  const isUnread = !item.read;
                  return (
                    <li key={item.id}>
                      <a
                        href={`${url.pathname}${url.search}${url.hash}`}
                        onClick={() => {
                          if (
                            isUnread &&
                            "notificationId" in item &&
                            typeof item.notificationId === "string"
                          )
                            onMarkRead(item.notificationId);
                        }}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-4 transition-colors hover:border-primary/60",
                          isUnread
                            ? "border-primary/40 bg-background"
                            : "border-border bg-transparent opacity-80",
                        )}
                      >
                        <span className="rounded-full bg-primary/15 p-2 text-primary">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm">{item.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {fmtDateTime(item.createdAt, lang)}
                          </p>
                        </div>
                        {item.read ? (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Check className="size-3" />
                            {t("notif.read")}
                          </span>
                        ) : (
                          isUnread && (
                            <span
                              className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                              aria-label={t("notif.unread")}
                            />
                          )
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
