import type { TranslationKey } from "@/i18n/en";
import type { AdminOrder } from "@/components/mh/admin/management/admin-order";
import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/format";

export function AdminOrderRow({
  order,
  lang,
  focused,
  t,
  onProgress,
}: {
  order: AdminOrder;
  lang: string;
  focused: boolean;
  t: (key: TranslationKey) => string;
  onProgress: (order: AdminOrder) => void;
}) {
  const date = fmtDateTime(order.placedAt, lang as "en" | "fr");
  return (
    <li
      id={`admin-order-${order.id}`}
      className={`space-y-2 p-4 transition-colors ${focused ? "rounded-lg bg-primary/10 ring-2 ring-primary" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>{order.member.displayName}</strong>{" "}
          <span className="text-sm text-muted-foreground">
            @{order.member.username} · {date} · {order.total} {order.currency}
          </span>
          <p className="text-sm">
            {t("admin.shopPayment")}:{" "}
            {t(`admin.shopPayment_${order.paymentStatus}` as TranslationKey)} ·{" "}
            {t("admin.shopFulfillment")}:{" "}
            {t(`admin.shopFulfillment_${order.fulfillmentStatus}` as TranslationKey)}
          </p>
        </div>
        {order.paymentStatus === "paid" && order.fulfillmentStatus !== "completed" && (
          <Button size="sm" onClick={() => onProgress(order)}>
            {t("admin.shopNextStep")}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {order.items.map((line) => `${line.name} × ${line.quantity}`).join(" · ")}
      </p>
    </li>
  );
}
