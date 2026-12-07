import { ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useBazaarStore } from "@/lib/store/bazaar/bazaar-store";
import { fmtMoney } from "@/lib/format";
import { api, apiErrorText } from "@/lib/api/client";
import type { Product } from "@/data/types";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { MediaPreview } from "@/components/mh/media/media-preview";
export function ShopCartSheet({
  cartItems,
  total,
  lang,
  checkout,
}: {
  cartItems: { i: number; p: Product }[];
  total: number;
  lang: string;
  checkout: () => void;
}) {
  const { t, cart, update } = useBazaarStore((store) => ({
    t: store.t,
    cart: store.state.cart,
    update: store.update,
  }));
  const confirm = useConfirmAction();
  const quantities = new Map<string, number>();
  for (const id of cart) quantities.set(id, (quantities.get(id) ?? 0) + 1);
  const removeProduct = async (p: Product) => {
    if (!(await confirm({ destructive: true }))) return;
    const quantity = quantities.get(p.id) ?? 0;
    try {
      if (quantity > 1) await api.patch(`/cart/items/${p.id}`, { quantity: quantity - 1 });
      else await api.delete(`/cart/items/${p.id}`);
      let removed = false;
      update((current) => ({
        ...current,
        cart: current.cart.filter((id) => {
          if (!removed && id === p.id) {
            removed = true;
            return false;
          }
          return true;
        }),
      }));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="mt-4">
          <ShoppingBag /> {t("shop.cart")} ({cartItems.length})
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("shop.cart")}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 space-y-3 overflow-y-auto px-4">
          {cartItems.length === 0 ? (
            <p className="text-muted-foreground">{t("shop.cartEmpty")}</p>
          ) : (
            cartItems.map(({ i, p }) => (
              <div key={i} className="flex items-center gap-3">
                <MediaPreview src={p.image} alt={p.name} className="size-14 shrink-0 rounded-md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{p.name}</div>
                  <div className="text-sm text-primary">{fmtMoney(p.price, lang)}</div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t("shop.remove")}
                  onClick={() => void removeProduct(p)}
                >
                  <Trash2 />
                </Button>
              </div>
            ))
          )}
        </div>
        <SheetFooter>
          <div className="flex justify-between font-semibold">
            <span>{t("shop.total")}</span>
            <span className="text-gold">{fmtMoney(total, lang)}</span>
          </div>
          <Button className="bg-gold" disabled={cartItems.length === 0} onClick={checkout}>
            {t("shop.checkout")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
