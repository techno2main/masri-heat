import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
  type WheelEvent,
} from "react";
import type { TranslationKey } from "@/i18n/en";
import type { AdminStore } from "@/lib/store/admin/admin-store";
import { ADMIN_LAST_TAB_KEY } from "@/components/mh/admin/management/admin_last_tab_key";
import { ADMIN_TAB_IDS } from "@/components/mh/admin/management/admin_tab_ids";

export function useAdminNavigation(role: string, t: AdminStore["t"], searchTab: string) {
  const [activeTab, setActiveTab] = useState(() => {
    const defaultTab = role === "ellene" ? "official" : "members";
    if (typeof window === "undefined") return defaultTab;
    try {
      const lastTab = window.localStorage.getItem(ADMIN_LAST_TAB_KEY);
      if (
        lastTab &&
        ADMIN_TAB_IDS.includes(lastTab) &&
        (lastTab !== "official" || role === "ellene")
      )
        return lastTab;
    } catch {
      /* Storage is optional. */
    }
    return defaultTab;
  });
  const activateTab = useCallback((tab: string) => startTransition(() => setActiveTab(tab)), []);
  const adminTabs = [
    ["members", "admin.members"],
    ["moderation", "admin.moderation"],
    ["events", "admin.events"],
    ["polls", "admin.polls"],
    ["invitations", "admin.invitations"],
    ["audit", "admin.audit"],
    ["stats", "admin.stats"],
    ["shop", "admin.shop"],
    ["plans", "admin.premiumPlans"],
    ["languages", "admin.languagesTab"],
    ["home", "admin.homeTabs"],
    ["badges", "admin.badgeManager"],
    ...(role === "ellene" ? [["official", "admin.ellenePanel"]] : []),
  ] as const;
  const previewTabIndex = useRef(0);
  const previewPositionRef = useRef<HTMLSpanElement>(null);
  const previousTitleRef = useRef<HTMLButtonElement>(null);
  const nextTitleRef = useRef<HTMLButtonElement>(null);
  const [tabMenuOpen, setTabMenuOpen] = useState(false);
  const tabTouchStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (ADMIN_TAB_IDS.includes(searchTab) && (searchTab !== "official" || role === "ellene"))
      activateTab(searchTab);
  }, [activateTab, role, searchTab]);
  useEffect(() => {
    if (!ADMIN_TAB_IDS.includes(activeTab) || (activeTab === "official" && role !== "ellene"))
      return;
    try {
      window.localStorage.setItem(ADMIN_LAST_TAB_KEY, activeTab);
    } catch {
      /* Storage is optional. */
    }
  }, [activeTab, role]);
  const longestAdminTabLabel = adminTabs
    .map(([, key]) => t(key as TranslationKey).toLocaleUpperCase())
    .reduce((longest, label) => (label.length > longest.length ? label : longest), "");
  const adminTabMenuMinWidth = `calc(${Math.ceil(longestAdminTabLabel.length * 1.1)}ch + 3rem)`;
  const activeTabIndex = Math.max(
    0,
    adminTabs.findIndex(([value]) => value === activeTab),
  );
  const navDisplayIndex = tabMenuOpen ? previewTabIndex.current : activeTabIndex;
  const previousAdminTab = adminTabs[navDisplayIndex - 1];
  const nextAdminTab =
    adminTabs[navDisplayIndex + 1] ??
    (navDisplayIndex === adminTabs.length - 1 ? adminTabs[0] : undefined);
  const updateNavPreview = (index: number) => {
    const nextIndex = Math.max(0, Math.min(adminTabs.length - 1, index));
    if (previewTabIndex.current === nextIndex) return;
    previewTabIndex.current = nextIndex;
    const previous = adminTabs[nextIndex - 1];
    const next =
      adminTabs[nextIndex + 1] ?? (nextIndex === adminTabs.length - 1 ? adminTabs[0] : undefined);
    if (previewPositionRef.current)
      previewPositionRef.current.textContent = `${nextIndex + 1}/${adminTabs.length}`;
    if (previousTitleRef.current) {
      previousTitleRef.current.textContent = previous ? t(previous[1] as TranslationKey) : "";
      previousTitleRef.current.classList.toggle("invisible", !previous);
      previousTitleRef.current.tabIndex = previous ? 0 : -1;
      previousTitleRef.current.setAttribute("aria-hidden", String(!previous));
    }
    if (nextTitleRef.current) {
      nextTitleRef.current.textContent = next ? t(next[1] as TranslationKey) : "";
      nextTitleRef.current.setAttribute(
        "aria-label",
        t(nextIndex === adminTabs.length - 1 ? "admin.firstTab" : "admin.nextTab"),
      );
    }
  };
  const changeAdminTabBy = (direction: -1 | 1) => {
    const index =
      direction === 1 && activeTabIndex === adminTabs.length - 1
        ? 0
        : Math.max(0, Math.min(adminTabs.length - 1, activeTabIndex + direction));
    const tab = adminTabs[index];
    if (tab) {
      activateTab(tab[0]);
      updateNavPreview(index);
    }
  };
  const previewTabFromScroll = (event: WheelEvent<HTMLDivElement>) => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    const content = event.currentTarget;
    window.requestAnimationFrame(() => {
      const viewport = content.querySelector<HTMLElement>("[data-radix-select-viewport]");
      if (!viewport) return;
      const middle = viewport.getBoundingClientRect().top + viewport.clientHeight / 2;
      const options = [...viewport.querySelectorAll<HTMLElement>('[role="option"]')];
      const index = options.findIndex((option) => {
        const bounds = option.getBoundingClientRect();
        return middle >= bounds.top && middle <= bounds.bottom;
      });
      if (index >= 0) updateNavPreview(index);
    });
  };
  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (touch) tabTouchStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = tabTouchStart.current;
    const touch = event.changedTouches[0];
    tabTouchStart.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 70 && Math.abs(dy) < 50) changeAdminTabBy(dx < 0 ? 1 : -1);
  };
  return {
    activeTab,
    activateTab,
    adminTabs,
    longestAdminTabLabel,
    adminTabMenuMinWidth,
    activeTabIndex,
    navDisplayIndex,
    previousAdminTab,
    nextAdminTab,
    updateNavPreview,
    changeAdminTabBy,
    previewTabFromScroll,
    onTouchStart,
    onTouchEnd,
    previewPositionRef,
    previousTitleRef,
    nextTitleRef,
    tabMenuOpen,
    setTabMenuOpen,
  };
}
