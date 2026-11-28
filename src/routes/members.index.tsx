import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { Avatar, MemberName, PageHeader, RoleBadge } from "@/components/mh/ui";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/members/")({
  head: () => pageHead("Members", "The members directory of the MASRI HEAT community."),
  component: Members,
});

function Members() {
  const { t, members, state } = useStore();
  const [q, setQ] = useState("");
  const list = members.filter(
    (m) =>
      !state.suspended.includes(m.id) &&
      `${m.displayName} ${m.username} ${m.country}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div>
      <PageHeader title={t("members.title")} subtitle={t("members.subtitle")} />
      <div className="relative mb-2 max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("members.search")}
          aria-label={t("members.search")}
          className="pl-9"
        />
      </div>
      <p className="mb-5 text-sm text-muted-foreground">{t("members.count", { n: list.length })}</p>
      {list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{t("members.empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((m) => (
            <Link
              key={m.id}
              to="/members/$id"
              params={{ id: m.id }}
              className="group overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/60"
            >
              <img
                src={m.cover}
                alt=""
                loading="lazy"
                className="h-20 w-full object-cover opacity-70 transition-opacity group-hover:opacity-100"
              />
              <div className="-mt-7 px-4 pb-4">
                <Avatar member={m} size="lg" />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    <MemberName member={m} />
                  </span>
                  <RoleBadge member={m} />
                </div>
                <div className="text-xs text-muted-foreground">
                  @{m.username} · {m.country}
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-foreground/80">{m.bio}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
