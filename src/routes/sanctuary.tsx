import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/format";

export const Route = createFileRoute("/sanctuary")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["unavailable"] === "string" ? { unavailable: search["unavailable"] } : {}),
    ...(typeof search["cat"] === "string" ? { cat: search["cat"] } : {}),
    ...(typeof search["collection"] === "string" ? { collection: search["collection"] } : {}),
  }),
  beforeLoad: ({ search, location }) => {
    throw redirect({ to: "/ellene", search, hash: location.hash, replace: true });
  },
  head: () =>
    pageHead("The Secret Chamber", "Ellene Masri’s artistic space and exclusive creations."),
});
