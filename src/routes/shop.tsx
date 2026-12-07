import { createFileRoute } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { useBazaarStore } from "@/lib/store/bazaar/bazaar-store";
import { fmtMoney, pageHead } from "@/lib/format";
import { api, apiErrorText } from "@/lib/api/client";
import type { Product } from "@/data/types";
import { ProductCard } from "@/components/mh/bazaar/product-card";
import { ShopCartSheet } from "@/components/mh/bazaar/shop-cart-sheet";
import { PageHeader, SectionTitle } from "@/components/mh/layout/ui";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { MediaPreview } from "@/components/mh/media/media-preview";

const CATS = ["apparel", "jewelry", "music", "digital"] as const;

export const Route = createFileRoute("/shop")({
  validateSearch: (s: Record<string, unknown>): { cat?: string } =>
    typeof s["cat"] === "string" ? { cat: s["cat"] } : {},
  head: () => pageHead("The Bazaar", "Official MASRI HEAT goods, physical and digital."),
  component: Shop,
});

function Shop() {
  const { t, state, update } = useBazaarStore((store) => ({
    t: store.t,
    update: store.update,
    state: { lang: store.lang, cart: store.state.cart, products: store.state.products },
  }));
  const confirm = useConfirmAction();
  const cat = Route.useSearch().cat ?? "all";
  const navigate = Route.useNavigate();
  const productById = new Map(state.products.map((product) => [product.id, product]));
  const cartItems = state.cart.flatMap((id, i) => {
    const product = productById.get(id);
    return product ? [{ i, p: product }] : [];
  });
  const total = cartItems.reduce((a, x) => a + x.p.price, 0);
  const list = cat === "all" ? state.products : state.products.filter((p) => p.category === cat);
  const checkout = async () => {
    if (!(await confirm({ destructive: true }))) return;
    try {
      await api.post("/checkout", {}, { "Idempotency-Key": crypto.randomUUID() });
      update((current) => ({ ...current, cart: [] }));
      toast.success(t("shop.checkoutDone"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };
  return (
    <div>
      <PageHeader title={t("shop.title")} subtitle={t("shop.subtitle")}>
        <ShopCartSheet cartItems={cartItems} total={total} lang={state.lang} checkout={checkout} />
      </PageHeader>
      <section className="mb-10">
        <SectionTitle>{t("shop.featured")}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-3">
          {state.products
            .filter((p) => p.featured)
            .map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
        </div>
      </section>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {(["all", ...CATS] as const).map((c) => (
          <button
            key={c}
            onClick={() => navigate({ to: ".", search: { cat: c } })}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-sm",
              cat === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {c === "all" ? t("common.all") : t(`shop.cat.${c}`)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {list.map((p) => (
          <ProductCard key={p.id} p={p} target />
        ))}
      </div>
    </div>
  );
}
