import type { Dispatch, SetStateAction } from "react";
import { Search } from "lucide-react";
import { useStore } from "@/lib/store-context";
import type { TranslationKey } from "@/i18n/en";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
export function TranslationFilters({
  query,
  setQuery,
  pageFilter,
  setPageFilter,
  pages,
  categoryFilter,
  setCategoryFilter,
  categories,
  statusFilter,
  setStatusFilter,
  sort,
  setSort,
}: {
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  pageFilter: string;
  setPageFilter: Dispatch<SetStateAction<string>>;
  pages: string[];
  categoryFilter: string;
  setCategoryFilter: Dispatch<SetStateAction<string>>;
  categories: string[];
  statusFilter: string;
  setStatusFilter: Dispatch<SetStateAction<string>>;
  sort: string;
  setSort: Dispatch<SetStateAction<"alpha" | "recent">>;
}) {
  const { t } = useStore((store) => ({ t: store.t }));
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          className="pl-9"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("admin.translationsSearch")}
        />
      </div>
      <Select
        value={pageFilter}
        onValueChange={(value) => {
          setPageFilter(value);
          setCategoryFilter("all");
        }}
      >
        <SelectTrigger aria-label={t("admin.translationsPage")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("admin.translationsAllPages")}</SelectItem>
          {pages.map((page) => (
            <SelectItem key={page} value={page}>
              {page}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={categoryFilter} onValueChange={setCategoryFilter}>
        <SelectTrigger aria-label={t("admin.translationsCategory")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("admin.translationsAllCategories")}</SelectItem>
          {categories.map((category) => (
            <SelectItem key={category} value={category}>
              {category}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="grid grid-cols-2 gap-2">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger aria-label={t("admin.translationsStatus")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("admin.translationsAllStatus")}</SelectItem>
            <SelectItem value="missing">{t("admin.translationsMissingOnly")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(value) => setSort(value as "alpha" | "recent")}>
          <SelectTrigger aria-label={t("admin.translationsSort")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alpha">{t("admin.translationsSortAlpha")}</SelectItem>
            <SelectItem value="recent">{t("admin.translationsSortRecent")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
