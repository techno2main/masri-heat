import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Star } from "lucide-react";
import { PageHeader } from "@/components/mh/layout/ui";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { Button } from "@/components/ui/button";
import {
  MemberDirectoryControls,
  type DirectoryFilter,
  type DirectorySort,
} from "@/components/mh/members/member-directory-controls";
import { MemberDirectoryCard } from "@/components/mh/members/member-directory-card";
import { useMemberFavorites } from "@/components/mh/members/use-member-favorites";
import type { Member } from "@/data/types";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { usePublicDataStore } from "@/lib/store/public/public-data-store";
import { badgeLabel } from "@/lib/badges";
import { withMemberAvatar } from "@/data/member-avatars";

export const Route = createFileRoute("/members/")({
  head: () => pageHead("The Dynasty", "The members directory of the MASRI HEAT community."),
  component: Members,
});

function uniqueMembers(rows: Member[]): Member[] {
  return [...new Map(rows.map((member) => [member.id, member])).values()];
}

function Members() {
  const { t, members, me, lang, accountId, badgeCatalog, update } = usePublicDataStore((store) => ({
    t: store.t,
    members: store.members,
    me: store.me,
    lang: store.lang,
    accountId: store.state.accountId,
    badgeCatalog: store.state.badgeCatalog,
    update: store.update,
  }));
  const confirm = useConfirmAction();
  const directory = useMemo(() => uniqueMembers(members.map(withMemberAvatar)), [members]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DirectoryFilter>("all");
  const [sort, setSort] = useState<DirectorySort>("name");
  const [role, setRole] = useState("all");
  const [country, setCountry] = useState("all");
  const [badge, setBadge] = useState("all");
  const { toggleFavorite, updatingId, favoriteError } = useMemberFavorites({ confirm, t, update });

  const countries = useMemo(
    () => [...new Set(directory.map((member) => member.country).filter(Boolean))].sort(),
    [directory],
  );
  const badges = useMemo(() => {
    const memberSpecificCodes = directory.flatMap((member) => member.badges);
    const availableCodes = badgeCatalog.length
      ? badgeCatalog.filter((item) => item.active).map((item) => item.code)
      : memberSpecificCodes;
    return [...new Set([...availableCodes])].sort((left, right) =>
      badgeLabel(left, lang, badgeCatalog, t).localeCompare(
        badgeLabel(right, lang, badgeCatalog, t),
        lang,
      ),
    );
  }, [badgeCatalog, directory, lang, t]);

  const visibleMembers = useMemo(() => {
    const collator = new Intl.Collator(lang, { sensitivity: "base", numeric: true });
    const compare = (left: Member, right: Member) => {
      if (sort === "oldest") {
        const dateOrder = left.joinedAt.localeCompare(right.joinedAt);
        if (dateOrder !== 0) return dateOrder;
      } else if (sort === "newest") {
        const dateOrder = right.joinedAt.localeCompare(left.joinedAt);
        if (dateOrder !== 0) return dateOrder;
      } else if (sort === "posts" && left.postsCount !== right.postsCount) {
        return right.postsCount - left.postsCount;
      }
      return collator.compare(left.displayName, right.displayName);
    };
    const normalizedQuery = query.trim().toLocaleLowerCase(lang);
    const matches = directory.filter((member) => {
      if (
        normalizedQuery &&
        !`${member.displayName} ${member.username} ${member.country}`
          .toLocaleLowerCase(lang)
          .includes(normalizedQuery)
      )
        return false;
      if (filter === "favorites" && !member.isFavorite) return false;
      if (filter === "female" && member.gender !== "female") return false;
      if (filter === "male" && member.gender !== "male") return false;
      if (filter === "unspecified" && member.gender !== undefined) return false;
      if (role !== "all" && member.role !== role) return false;
      if (country !== "all" && member.country !== country) return false;
      if (badge !== "all" && !member.badges.includes(badge)) return false;
      return true;
    });

    const currentMember = directory.find((member) => member.id === accountId) ?? me;
    const self =
      currentMember && !["ellene", "admin"].includes(currentMember.role) ? [currentMember] : [];
    const remaining = matches;
    const orderedIds = new Set(self.map((member) => member.id));
    const takeGroup = (predicate: (member: Member) => boolean) => {
      const group = remaining
        .filter((member) => !orderedIds.has(member.id) && predicate(member))
        .sort(compare);
      for (const member of group) orderedIds.add(member.id);
      return group;
    };
    const artist = takeGroup((member) => member.role === "ellene");
    const admins = takeGroup((member) => member.role === "admin");
    const favorites = takeGroup((member) => member.isFavorite === true);
    const others = remaining.filter((member) => !orderedIds.has(member.id)).sort(compare);

    return [...artist, ...admins, ...self, ...favorites, ...others];
  }, [accountId, badge, country, directory, filter, lang, me, query, role, sort]);

  const clearFilters = () => {
    setQuery("");
    setFilter("all");
    setSort("name");
    setRole("all");
    setCountry("all");
    setBadge("all");
  };
  const hasFilters = Boolean(
    query ||
    filter !== "all" ||
    role !== "all" ||
    country !== "all" ||
    badge !== "all" ||
    sort !== "name",
  );

  return (
    <div>
      <PageHeader title={t("members.title")} subtitle={t("members.subtitle")} />
      <MemberDirectoryControls
        filter={filter}
        setFilter={setFilter}
        query={query}
        setQuery={setQuery}
        sort={sort}
        setSort={setSort}
        role={role}
        setRole={setRole}
        country={country}
        setCountry={setCountry}
        badge={badge}
        setBadge={setBadge}
        countries={countries}
        badges={badges}
        badgeLabel={(value) => badgeLabel(value, lang, badgeCatalog, t)}
        t={t}
      />
      <div className="mb-5 mt-4 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {visibleMembers.length === 1
            ? t("members.countOne")
            : t("members.count", { n: visibleMembers.length })}
        </p>
        {hasFilters && (
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
            {t("members.resetFilters")}
          </Button>
        )}
      </div>
      {favoriteError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {t("members.favoriteError")}
        </p>
      )}
      {visibleMembers.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{t("members.empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleMembers.map((member) => (
            <MemberDirectoryCard
              key={member.id}
              member={member}
              isSelf={member.id === (accountId ?? me?.id)}
              updating={updatingId === member.id}
              onToggle={(selected) => void toggleFavorite(selected)}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
}
