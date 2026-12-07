import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/format";
import { AdminPage } from "@/components/mh/admin/management/admin-page";

export const Route = createFileRoute("/admin")({
  head: () =>
    pageHead("The Pharaoh’s Eye", "Manage MASRI HEAT members, content, events and polls."),
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search["tab"] === "string" ? search["tab"] : "",
    order: typeof search["order"] === "string" ? search["order"] : "",
    member: typeof search["member"] === "string" ? search["member"] : "",
    status: typeof search["status"] === "string" ? search["status"] : "",
    focus: typeof search["focus"] === "string" ? search["focus"] : "",
    kind: typeof search["kind"] === "string" ? search["kind"] : "",
    q: typeof search["q"] === "string" ? search["q"] : "",
  }),
  component: Admin,
});

function Admin() {
  return <AdminPage search={Route.useSearch()} />;
}
