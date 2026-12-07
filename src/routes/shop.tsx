import { createFileRoute } from "@tanstack/react-router";
import { ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useBazaarStore } from "@/lib/store/bazaar/bazaar-store";
import { fmtMoney, pageHead } from "@/lib/format";
import { api, apiErrorText } from "@/lib/api/client";
import type { Product } from "@/data/types";
import { PageHeader, SectionTitle } from "@/components/mh/ui";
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
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { MediaPreview } from "@/components/mh/media-preview";

const CATS = ["apparel", "jewelry", "music", "digital"] as const;

export const Route = createFileRoute("/shop")({
  validateSearch: (s: Record<string, unknown>): { cat?: string } =>
    typeof s["cat"] === "string" ? { cat: s["cat"] } : {},
  head: () => pageHead("The Bazaar", "Official MASRI HEAT goods, physical and digital."),
  component: Shop,
});

function ProductCard({ p, target = false }: { p: Product; target?: boolean }) {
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
  const cartQuantities = new Map<string, number>();
  for (const id of state.cart) cartQuantities.set(id, (cartQuantities.get(id) ?? 0) + 1);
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
                    <MediaPreview
                      src={p.image}
                      alt={p.name}
                      className="size-14 shrink-0 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{p.name}</div>
                      <div className="text-sm text-primary">{fmtMoney(p.price, state.lang)}</div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t("shop.remove")}
                      onClick={async () => {
                        if (!(await confirm({ destructive: true }))) return;
                        const quantity = cartQuantities.get(p.id) ?? 0;
                        try {
                          if (quantity > 1)
                            await api.patch(`/cart/items/${p.id}`, { quantity: quantity - 1 });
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
                      }}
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
                <span className="text-gold">{fmtMoney(total, state.lang)}</span>
              </div>
              <Button className="bg-gold" disabled={cartItems.length === 0} onClick={checkout}>
                {t("shop.checkout")}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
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
