import type { PremiumItem } from "@/data/types";
import { APP_CONFIG } from "@/config/app";
import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import type { Role } from "@/config/app";
import { fetchPurchases } from "./public-api-utils";

export async function loadMembershipData(role: Role): Promise<Partial<State>> {
  const [plans, premium] = await Promise.all([
    api.get<{ code: string; amount: string }[]>("/plans"),
    role === "premium" || role === "admin" || role === "ellene"
      ? api.get<PremiumItem[]>("/premium-items")
      : Promise.resolve([] as PremiumItem[]),
  ]);
  const purchases = await fetchPurchases();
  return {
    premium,
    purchases,
    premiumPlans: {
      monthly: Number(
        plans.find((plan) => plan.code === "monthly")?.amount ?? APP_CONFIG.premiumPlans.monthly,
      ),
      annual: Number(
        plans.find((plan) => plan.code === "annual")?.amount ?? APP_CONFIG.premiumPlans.annual,
      ),
      monthlyActive: plans.some((plan) => plan.code === "monthly"),
      annualActive: plans.some((plan) => plan.code === "annual"),
    },
  };
}
