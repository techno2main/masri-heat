import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, Star } from "lucide-react";
import { Avatar, MemberName, PageHeader, RoleBadge } from "@/components/mh/ui";
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { BADGE_CODES, type Member } from "@/data/types";
import type { TranslationKey } from "@/i18n/en";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { useStore } from "@/lib/store-context";
import { cn } from "@/lib/utils";
import { MediaPreview } from "@/components/mh/media-preview";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/members/")({
  head: () => pageHead("The Dynasty", "The members directory of the MASRI HEAT community."),
  component: Members,
});

type DirectoryFilter = "all" | "favorites" | "female" | "male" | "unspecified";
type DirectorySort = "name" | "oldest" | "newest" | "posts";

function uniqueMembers(rows: Member[]): Member[] {
  return [...new Map(rows.map((member) => [member.id, member])).values()];
}

function Members() {
  const { t, members, me, state } = useStore();
  const confirm = useConfirmAction();
  const [directory, setDirectory] = useState<Member[]>(() => uniqueMembers(members));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DirectoryFilter>("all");
  const [sort, setSort] = useState<DirectorySort>("name");
  const [role, setRole] = useState("all");
  const [country, setCountry] = useState("all");
  const [badge, setBadge] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [favoriteError, setFavoriteError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);

    void (async () => {
      try {
        const firstPage = await api.getPage<Member>("/members?per_page=50&page=1");
        const pageCount = Number(firstPage.meta?.["totalPages"] ?? 1);
        const otherPages = await Promise.all(
          Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
            api.getPage<Member>(`/members?per_page=50&page=${index + 2}`),
          ),
        );
        const rows = [...firstPage.data, ...otherPages.flatMap((page) => page.data)];
        if (active) setDirectory(uniqueMembers(rows));
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [retry]);

  const countries = useMemo(
    () => [...new Set(directory.map((member) => member.country).filter(Boolean))].sort(),
    [directory],
  );
  const badges = useMemo(() => {
    const memberSpecificCodes = directory.flatMap((member) => member.badges);
    return [...new Set([...BADGE_CODES, ...memberSpecificCodes])].sort((left, right) =>
      t(`badge.${left}` as TranslationKey).localeCompare(
        t(`badge.${right}` as TranslationKey),
        state.lang,
      ),
    );
  }, [directory, state.lang, t]);

  const visibleMembers = useMemo(() => {
    const collator = new Intl.Collator(state.lang, { sensitivity: "base", numeric: true });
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
    const normalizedQuery = query.trim().toLocaleLowerCase(state.lang);
    const matches = directory.filter((member) => {
      if (
        normalizedQuery &&
        !`${member.displayName} ${member.username} ${member.country}`
          .toLocaleLowerCase(state.lang)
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

    const currentMember = directory.find((member) => member.id === state.accountId) ?? me;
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
  }, [badge, country, directory, filter, me, query, role, sort, state.accountId, state.lang]);

  const clearFilters = () => {
    setQuery("");
    setFilter("all");
    setSort("name");
    setRole("all");
    setCountry("all");
    setBadge("all");
  };

  const toggleFavorite = async (member: Member) => {
    const adding = !member.isFavorite;
    const accepted = await confirm({
      description: t(adding ? "members.confirmAddFavorite" : "members.confirmRemoveFavorite"),
    });
    if (!accepted) return;

    setUpdatingId(member.id);
    setFavoriteError(false);
    try {
      const path = `/members/${encodeURIComponent(member.id)}/favorite`;
      if (adding) await api.put(path);
      else await api.delete(path);
      setDirectory((current) =>
        current.map((item) => (item.id === member.id ? { ...item, isFavorite: adding } : item)),
      );
    } catch (error) {
      setFavoriteError(true);
      console.error("Unable to update member favorite", apiErrorText(t, error));
    } finally {
      setUpdatingId(null);
    }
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
      <div className="space-y-4">
        <ToggleGroup
          type="single"
          value={filter}
          onValueChange={(value) => value && setFilter(value as DirectoryFilter)}
          aria-label={t("members.filter.all")}
          className="flex flex-wrap justify-start gap-2"
        >
          {(["all", "favorites", "female", "male", "unspecified"] as const).map((value) => (
            <ToggleGroupItem
              key={value}
              value={value}
              aria-pressed={filter === value}
              className="rounded-full border border-border px-4 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {t(`members.filter.${value}` as TranslationKey)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative sm:col-span-2 xl:col-span-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("members.search")}
              aria-label={t("members.search")}
              className="pl-9"
            />
          </div>
          <Select value={sort} onValueChange={(value) => setSort(value as DirectorySort)}>
            <SelectTrigger aria-label={t("members.sort.label")}>
              <SelectValue placeholder={t("members.sort.label")} />
            </SelectTrigger>
            <SelectContent>
              {(["name", "oldest", "newest", "posts"] as const).map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`members.sort.${value}` as TranslationKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger aria-label={t("members.roleFilter")}>
              <SelectValue placeholder={t("members.roleFilter")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("members.roleFilter")}</SelectItem>
              {(["ellene", "admin", "premium", "member"] as const).map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`role.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={country} onValueChange={setCountry}>
            <SelectTrigger aria-label={t("members.countryFilter")}>
              <SelectValue placeholder={t("members.countryFilter")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("members.countryFilter")}</SelectItem>
              {countries.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={badge} onValueChange={setBadge}>
            <SelectTrigger aria-label={t("members.badgeFilter")}>
              <SelectValue placeholder={t("members.badgeFilter")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("members.badgeFilter")}</SelectItem>
              {badges.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`badge.${value}` as TranslationKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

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
      {loadError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-destructive/40 p-4"
        >
          <p className="text-sm text-destructive">{t("members.loadError")}</p>
          <Button type="button" variant="outline" onClick={() => setRetry((value) => value + 1)}>
            {t("members.retry")}
          </Button>
        </div>
      )}
      {loading && directory.length === 0 ? (
        <p role="status" className="py-10 text-center text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : visibleMembers.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{t("members.empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleMembers.map((member) => {
            const isSelf = member.id === (state.accountId ?? me?.id);
            const isArtist = member.role === "ellene";
            const isAdmin = member.role === "admin";
            return (
              <article
                key={member.id}
                className={cn(
                  "group relative overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary/60",
                  isSelf && "border-primary ring-2 ring-primary/40",
                  !isSelf && isArtist && "border-accent/70 ring-1 ring-accent/30",
                  !isSelf && !isArtist && isAdmin && "border-sky-500/60 ring-1 ring-sky-500/20",
                  !isSelf && !isArtist && !isAdmin && "border-border",
                )}
              >
                <div className="relative">
                  <MediaPreview
                    src={member.cover}
                    alt=""
                    className="h-20 w-full opacity-70 transition-opacity group-hover:opacity-100"
                    mediaClassName="object-cover"
                  />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {isSelf && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                        {t("members.you")}
                      </span>
                    )}
                    {!isSelf && isArtist && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                        {t("members.artist")}
                      </span>
                    )}
                    {!isSelf && isAdmin && (
                      <span className="rounded-full bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">
                        {t("members.admin")}
                      </span>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="absolute right-2 top-2 rounded-full bg-background/90"
                    aria-label={t(
                      member.isFavorite ? "members.removeFavorite" : "members.addFavorite",
                      { name: member.displayName },
                    )}
                    aria-pressed={member.isFavorite === true}
                    disabled={isSelf || updatingId === member.id}
                    onClick={() => void toggleFavorite(member)}
                  >
                    <Star
                      className={cn("size-4", member.isFavorite && "fill-current text-primary")}
                    />
                  </Button>
                </div>
                <Link to="/members/$id" params={{ id: member.id }} className="block px-4 pb-4">
                  <div className="-mt-7">
                    <Avatar member={member} size="lg" />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-semibold">
                      <MemberName member={member} />
                    </span>
                    <RoleBadge member={member} />
                  </div>
                  <div className="text-xs text-muted-foreground">
                    @{member.username} · {member.country}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-foreground/80">{member.bio}</p>
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
