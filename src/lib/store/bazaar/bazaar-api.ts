import type { Product } from "@/data/types";
import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import { fetchProducts, fetchPurchases } from "../public/public-api-utils";

export async function loadCartData(): Promise<Partial<State>> {
  const cart = await api.get<{ items: { product: Product; quantity: number }[] }>("/cart");
  return {
    cart: cart.items.flatMap((item) =>
      Array.from({ length: item.quantity }, () => item.product.id),
    ),
  };
}

export async function loadBazaarData(): Promise<Partial<State>> {
  const [products, cart, purchases] = await Promise.all([
    fetchProducts(),
    api.get<{ items: { product: Product; quantity: number }[] }>("/cart"),
    fetchPurchases(),
  ]);
  return {
    products,
    cart: cart.items.flatMap((item) =>
      Array.from({ length: item.quantity }, () => item.product.id),
    ),
    purchases,
  };
}
