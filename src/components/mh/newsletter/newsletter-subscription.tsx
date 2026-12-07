import { Mail, MailCheck, MailX } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";

export function NewsletterSubscription({ className }: { className?: string }) {
  const { t, me, subscribed, refresh } = useStore((store) => ({
    t: store.t,
    me: store.me,
    subscribed: !!store.me && store.state.newsletterSubscribed.includes(store.me.id),
    refresh: store.refresh,
  }));
  const confirm = useConfirmAction();
  const toggle = async () => {
    if (!me) return;
    if (!(await confirm())) return;
    const request = subscribed
      ? api.delete("/newsletters/subscription")
      : api.put("/newsletters/subscription");
    void request
      .then(() => refresh())
      .then(() => toast.success(t(subscribed ? "news.unsubscribedToast" : "news.subscribedToast")))
      .catch((error: unknown) => toast.error(apiErrorText(t, error)));
  };
  const Icon = subscribed ? MailCheck : Mail;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-xl border p-4 sm:p-5",
        subscribed ? "border-primary/50 bg-primary/5" : "border-border bg-card",
        className,
      )}
    >
      <span
        className={cn(
          "rounded-full p-2.5",
          subscribed ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {t("news.status")}
        </p>
        <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold">
          <span
            className={cn(
              "size-2 rounded-full",
              subscribed ? "bg-primary" : "bg-muted-foreground/60",
            )}
            aria-hidden
          />
          <span className={cn(subscribed ? "text-primary" : "text-foreground")}>
            {t(subscribed ? "news.subscribed" : "news.notSubscribed")}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t(subscribed ? "news.subscribedText" : "news.notSubscribedText")}
        </p>
      </div>
      <Button
        variant={subscribed ? "outline" : "default"}
        size="sm"
        onClick={toggle}
        disabled={!me}
      >
        {subscribed ? <MailX /> : <Mail />}
        {t(subscribed ? "news.unsubscribe" : "news.subscribe")}
      </Button>
    </div>
  );
}
