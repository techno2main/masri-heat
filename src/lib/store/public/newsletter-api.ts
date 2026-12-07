import type { Newsletter, NewsletterSummary } from "@/data/types";
import { api } from "@/lib/api/client";
import type { State } from "@/lib/store-context";
import { fetchMembers } from "./public-api-utils";

export async function loadNewsletterIndex(accountId: string): Promise<Partial<State>> {
  const [page, membersData] = await Promise.all([
    api.getPage<NewsletterSummary>("/newsletters"),
    fetchMembers(),
  ]);
  return {
    newsletters: page.data,
    newsletterSubscribers: Number(page.meta?.["subscribers"] ?? 0),
    newsletterSubscribed: (page.meta?.["subscribed"] as boolean | undefined) ? [accountId] : [],
    membersData,
  };
}

export async function fetchNewsletterDetail(id: string): Promise<Newsletter> {
  return api.get<Newsletter>(`/newsletters/${encodeURIComponent(id)}`);
}
