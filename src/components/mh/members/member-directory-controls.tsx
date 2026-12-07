import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { StoreContextValue } from "@/lib/store-context";
import type { TranslationKey } from "@/i18n/en";

export type DirectoryFilter = "all" | "favorites" | "female" | "male" | "unspecified";
export type DirectorySort = "name" | "oldest" | "newest" | "posts";

export function MemberDirectoryControls({
  filter,
  setFilter,
  query,
  setQuery,
  sort,
  setSort,
  role,
  setRole,
  country,
  setCountry,
  badge,
  setBadge,
  countries,
  badges,
  badgeLabel,
  t,
}: {
  filter: DirectoryFilter;
  setFilter: (value: DirectoryFilter) => void;
  query: string;
  setQuery: (value: string) => void;
  sort: DirectorySort;
  setSort: (value: DirectorySort) => void;
  role: string;
  setRole: (value: string) => void;
  country: string;
  setCountry: (value: string) => void;
  badge: string;
  setBadge: (value: string) => void;
  countries: string[];
  badges: string[];
  badgeLabel: (badge: string) => string;
  t: StoreContextValue["t"];
}) {
  return (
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
                {badgeLabel(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
