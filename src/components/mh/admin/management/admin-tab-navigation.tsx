import { ArrowDown, ArrowUp, RotateCcw, UserPlus } from "lucide-react";
import type { TranslationKey } from "@/i18n/en";
import type { useAdminNavigation } from "@/components/mh/admin/hooks/use-admin-navigation";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function AdminTabNavigation({
  nav,
  activeTab,
  t,
  onAddMember,
}: {
  nav: ReturnType<typeof useAdminNavigation>;
  activeTab: string;
  t: (key: TranslationKey) => string;
  onAddMember: () => void;
}) {
  const {
    activeTabIndex,
    adminTabs,
    adminTabMenuMinWidth,
    longestAdminTabLabel,
    navDisplayIndex,
    previousAdminTab,
    nextAdminTab,
    previewPositionRef,
    previousTitleRef,
    nextTitleRef,
    setTabMenuOpen,
    updateNavPreview,
    activateTab,
    previewTabFromScroll,
    changeAdminTabBy,
  } = nav;
  return (
    <div className="sticky top-16 z-20 -mx-4 mb-4 flex items-center gap-2 border-y border-border bg-background/95 px-4 py-2 shadow-lg backdrop-blur-md">
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Select
          value={activeTab}
          onOpenChange={(open) => {
            setTabMenuOpen(open);
            if (open) updateNavPreview(activeTabIndex);
          }}
          onValueChange={(value) => {
            activateTab(value);
            updateNavPreview(
              Math.max(
                0,
                adminTabs.findIndex(([tab]) => tab === value),
              ),
            );
          }}
        >
          <SelectTrigger className="h-7 w-max min-w-0 border-accent bg-accent px-2 text-[10px] font-semibold uppercase text-accent-foreground hover:bg-accent sm:h-9 sm:px-3 sm:text-sm">
            <SelectValue />
            <span
              aria-hidden="true"
              className="invisible h-0 whitespace-nowrap text-[10px] uppercase sm:text-sm"
            >
              {longestAdminTabLabel}
            </span>
          </SelectTrigger>
          <SelectContent
            className="text-[10px] sm:text-sm"
            style={{ minWidth: adminTabMenuMinWidth }}
            onWheel={previewTabFromScroll}
          >
            {adminTabs.map(([value, key], index) => (
              <SelectItem
                key={value}
                value={value}
                className={`text-[10px] uppercase transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground sm:text-sm ${value === activeTab ? "bg-accent text-accent-foreground" : ""}`}
                onFocus={() => {
                  if (window.matchMedia("(min-width: 1024px)").matches) updateNavPreview(index);
                }}
                onPointerMove={() => {
                  if (window.matchMedia("(min-width: 1024px)").matches) updateNavPreview(index);
                }}
              >
                {t(key as TranslationKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span
          ref={previewPositionRef}
          className="shrink-0 text-xs tabular-nums text-muted-foreground"
        >
          {navDisplayIndex + 1}/{adminTabs.length}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 justify-center">
        {activeTab === "members" && (
          <Button
            type="button"
            variant="outline"
            className="h-7 shrink-0 border-primary/40 px-1.5 text-primary sm:h-9 sm:px-3"
            aria-label={t("admin.add")}
            title={t("admin.add")}
            onClick={onAddMember}
          >
            <UserPlus className="size-3.5 sm:size-4 lg:mr-2" />
            <span className="hidden lg:inline">{t("admin.add")}</span>
          </Button>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <button
          ref={previousTitleRef}
          type="button"
          className={`hidden h-8 max-w-24 cursor-pointer items-center truncate rounded-md border border-transparent px-2 text-right text-xs uppercase text-muted-foreground transition-colors hover:border-input hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:inline-flex sm:h-9 lg:max-w-36 ${previousAdminTab ? "" : "invisible"}`}
          aria-label={t("admin.previousTab")}
          tabIndex={previousAdminTab ? 0 : -1}
          aria-hidden={!previousAdminTab}
          onClick={() => changeAdminTabBy(-1)}
        >
          {previousAdminTab ? t(previousAdminTab[1] as TranslationKey) : ""}
        </button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="size-7 shrink-0 sm:size-9"
          disabled={activeTabIndex === 0}
          aria-label={t("admin.previousTab")}
          onClick={() => changeAdminTabBy(-1)}
        >
          <ArrowUp className="-rotate-90" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="size-7 shrink-0 sm:size-9"
          aria-label={t(
            activeTabIndex === adminTabs.length - 1 ? "admin.firstTab" : "admin.nextTab",
          )}
          onClick={() => changeAdminTabBy(1)}
        >
          {activeTabIndex === adminTabs.length - 1 ? (
            <RotateCcw />
          ) : (
            <ArrowDown className="-rotate-90" />
          )}
        </Button>
        <button
          ref={nextTitleRef}
          type="button"
          className="hidden h-8 max-w-24 cursor-pointer items-center truncate rounded-md border border-transparent px-2 text-xs uppercase text-muted-foreground transition-colors hover:border-input hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:inline-flex sm:h-9 lg:max-w-36"
          aria-label={t(
            navDisplayIndex === adminTabs.length - 1 ? "admin.firstTab" : "admin.nextTab",
          )}
          onClick={() => changeAdminTabBy(1)}
        >
          {nextAdminTab ? t(nextAdminTab[1] as TranslationKey) : ""}
        </button>
      </div>
    </div>
  );
}
