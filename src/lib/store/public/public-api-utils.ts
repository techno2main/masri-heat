import type { EventItem, Member, Poll, Product, Purchase } from "@/data/types";
import { withMemberAvatar } from "@/data/member-avatars";
import { api } from "@/lib/api/client";
import type { PollState } from "@/lib/store/store-types";

export async function fetchMembers(): Promise<Member[]> {
  const result = await api.getPage<Member>("/members?per_page=50");
  return result.data.map(withMemberAvatar);
}

export async function fetchEvents(): Promise<EventItem[]> {
  const first = await api.getPage<EventItem>("/events?per_page=50");
  const totalPages = Number(first.meta?.["totalPages"] ?? 1);
  const remaining = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
      api.getPage<EventItem>(`/events?per_page=50&page=${index + 2}`),
    ),
  );
  return [...first.data, ...remaining.flatMap((page) => page.data)];
}

export async function fetchPolls(): Promise<PollState> {
  const polls = await api.get<Poll[]>("/polls");
  return {
    polls,
    votes: Object.fromEntries(
      polls.flatMap((poll) => (poll.myVote ? [[poll.id, poll.myVote]] : [])),
    ),
  };
}

export async function fetchProducts(): Promise<Product[]> {
  const products = await api.get<Product[]>("/products?per_page=50");
  return products.map((product) => ({ ...product, price: Number(product.price) }));
}

export async function fetchPurchases(): Promise<Purchase[]> {
  const result = await api.getPage<Purchase>("/purchases?per_page=50");
  return result.data.map((purchase) => ({
    ...purchase,
    amount: Number(purchase.amount),
    date: (purchase as Purchase & { occurredOn?: string }).occurredOn ?? purchase.date,
  }));
}
