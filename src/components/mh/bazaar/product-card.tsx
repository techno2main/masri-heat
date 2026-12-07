import { toast } from "sonner";
import { useBazaarStore } from "@/lib/store/bazaar/bazaar-store";
import { fmtMoney } from "@/lib/format";
import { api, apiErrorText } from "@/lib/api/client";
import type { Product } from "@/data/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { MediaPreview } from "@/components/mh/media/media-preview";
export function ProductCard({ p, target = false }: { p: Product; target?: boolean }) {
  const { t, lang, quantity, update } = useBazaarStore((store) => ({
    t: store.t,
    lang: store.lang,
    update: store.update,
    quantity: store.state.cart.reduce((count, id) => count + Number(id === p.id), 0),
  }));
  const confirm = useConfirmAction();
  return (
    <article
      id={target ? `product-${p.id}` : undefined}
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow"
    >
      <MediaPreview src={p.image} alt={p.name} className="aspect-square w-full" />
      <div className="flex flex-1 flex-col p-4">
        <div className="text-xs uppercase tracking-wider text-accent">
          {p.digital ? t("shop.digital") : t("shop.physical")}
        </div>
        <h3 className="mt-1 font-semibold">{p.name}</h3>
        <p className="mt-1 flex-1 text-sm text-muted-foreground">{p.description}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="font-display text-lg font-bold text-gold">
            {fmtMoney(p.price, lang)}
          </span>
          <Button
            size="sm"
            onClick={async () => {
              if (!(await confirm())) return;
              try {
                if (quantity) await api.patch(`/cart/items/${p.id}`, { quantity: quantity + 1 });
                else await api.post("/cart/items", { productId: p.id, quantity: 1 });
                update((currentState) => ({
                  ...currentState,
                  cart: [...currentState.cart, p.id],
                }));
                toast.success(t("shop.added"));
              } catch (error) {
                toast.error(apiErrorText(t, error));
              }
            }}
          >
            {t("shop.add")}
          </Button>
        </div>
      </div>
    </article>
  );
}
