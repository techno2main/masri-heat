import type { BadgeCatalogItem, GalleryItem, PremiumItem, Product } from "@/data/types";
import { api } from "@/lib/api/client";
import type { Role } from "@/config/app";
import { fetchMembers, fetchPolls } from "./public-api-utils";
import type { HomePayload } from "../store-types";
import type { State } from "@/lib/store-context";

export async function loadHomeData(role: Role): Promise<Partial<State>> {
  const [home, membersData, pollState, products, cart, badgeCatalog, premium] = await Promise.all([
    api.get<HomePayload>("/home"),
    fetchMembers(),
    fetchPolls(),
    api.get<Product[]>("/products?per_page=50"),
    api.get<{ items: { product: Product; quantity: number }[] }>("/cart"),
    api.get<BadgeCatalogItem[]>("/badges"),
    role === "premium" || role === "admin" || role === "ellene"
      ? api.get<PremiumItem[]>("/premium-items")
      : Promise.resolve([] as PremiumItem[]),
  ]);
  const premiumItems = premium.length
    ? premium
    : home.premium.map((item) => ({
        id: item.id,
        title: item.title,
        kind: "collection" as const,
        image: (item as PremiumItem & { cover?: string }).cover ?? item.image,
        description: item.description ?? "",
      }));
  return {
    posts: home.posts,
    events: home.events,
    polls: pollState.polls,
    votes: pollState.votes,
    announcements: home.announcements,
    gallery: home.gallery,
    premium: premiumItems,
    homeTabs: [
      ...new Set(
        (home.homeTabs ?? ["wall", "ellene"]).map((tab) => (tab === "sanctuary" ? "ellene" : tab)),
      ),
    ],
    products: products.map((product) => ({ ...product, price: Number(product.price) })),
    cart: cart.items.flatMap((item) =>
      Array.from({ length: item.quantity }, () => item.product.id),
    ),
    badgeCatalog,
    membersData,
    communityStats: home.stats,
  };
}
