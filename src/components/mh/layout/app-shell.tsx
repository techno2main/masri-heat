import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  Calendar,
  ClipboardList,
  Crown,
  Gem,
  Home,
  Images,
  Landmark,
  Menu,
  MessagesSquare,
  ScrollText,
  Shield,
  ShoppingCart,
  Sparkles,
  Users,
} from "lucide-react";
import { useNavigationStore } from "@/lib/store/navigation/navigation-store";
import { LangToggle } from "@/components/mh/localization/language-toggle";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useHashHighlight } from "@/lib/use-hash-highlight";
import { PendingBadge } from "@/components/mh/notifications/pending-badge";
import { AccountMenu, Logo } from "./account-menu";
import { BackToTop } from "./back-to-top";
import { NavLinks } from "./nav-links";
import { NAV, PUBLIC, type NavItem } from "./nav-items";
export function AppShell({ children }: { children: ReactNode }) {
  const {
    hydrated,
    me,
    t,
    unread,
    pendingEventCount,
    pollPendingCount,
    sectionCounts,
    cartCount,
    isAdmin,
    refreshNotificationCounts,
  } = useNavigationStore((store) => ({
    hydrated: store.hydrated,
    me: store.me,
    t: store.t,
    unread: store.unread,
    pendingEventCount: store.eventPendingCount,
    pollPendingCount: store.pollPendingCount,
    sectionCounts: store.sectionCounts,
    cartCount: store.cartCount,
    isAdmin: store.isAdmin,
    refreshNotificationCounts: store.refreshNotificationCounts,
  }));
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useHashHighlight(hash, true, pathname);
  const pendingEvents = pendingEventCount || Number(sectionCounts["/events"] ?? 0);
  const pendingAdminCount = isAdmin
    ? Number(sectionCounts["adminModeration"] ?? 0) + Number(sectionCounts["adminOrders"] ?? 0)
    : 0;
  const decreeCount = unread + pendingEvents + pendingAdminCount;
  const counts: Record<string, number> = {
    ...sectionCounts,
    "/events": pendingEvents,
    "/notifications": decreeCount,
    "/shop": (sectionCounts["/shop"] ?? 0) + cartCount,
    "/oracle": (sectionCounts["/oracle"] ?? 0) + pollPendingCount,
  };
  const isPublic = PUBLIC.includes(pathname);

  useEffect(() => {
    if (hydrated && !me && !isPublic) navigate({ to: "/login", replace: true });
  }, [hydrated, me, isPublic, navigate]);

  useEffect(() => {
    if (!hydrated || !me) return;
    const sync = () => {
      if (document.visibilityState === "visible")
        void refreshNotificationCounts().catch(() => undefined);
    };
    const timer = window.setInterval(sync, 20_000);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [hydrated, me, refreshNotificationCounts]);

  useEffect(() => {
    const isMediaTarget = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("img, video"));
    const blockImageContextMenu = (event: MouseEvent) => {
      if (isMediaTarget(event.target)) event.preventDefault();
    };
    const blockImageDrag = (event: DragEvent) => {
      if (isMediaTarget(event.target)) event.preventDefault();
    };
    const blockImageAuxClick = (event: MouseEvent) => {
      if (event.button === 1 && isMediaTarget(event.target)) event.preventDefault();
    };
    document.addEventListener("contextmenu", blockImageContextMenu, true);
    document.addEventListener("dragstart", blockImageDrag, true);
    document.addEventListener("auxclick", blockImageAuxClick, true);
    return () => {
      document.removeEventListener("contextmenu", blockImageContextMenu, true);
      document.removeEventListener("dragstart", blockImageDrag, true);
      document.removeEventListener("auxclick", blockImageAuxClick, true);
    };
  }, []);

  if (isPublic)
    return (
      <div className="min-h-screen">
        {children}
        <BackToTop />
      </div>
    );
  if (!hydrated || !me) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Sparkles className="size-8 animate-pulse text-primary" />
      </div>
    );
  }

  const bottom: NavItem[] = ["/", "/wall", "/events", "/notifications"].map((to) =>
    NAV.find((n) => n.to === to)!,
  );
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-6 overflow-y-auto border-r border-sidebar-border bg-sidebar p-4 lg:flex">
        <div className="px-2 pt-2">
          <Logo />
        </div>
        <NavLinks counts={counts} />
      </aside>
      <div className="min-w-0 pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="flex-1" />
          <LangToggle />
          <Link
            to="/notifications"
            className="relative rounded-full p-2 text-muted-foreground hover:text-foreground"
            aria-label={t("nav.notifications")}
          >
            <Bell className="size-5" />
            <span className="absolute -right-1 -top-1">
              <PendingBadge count={decreeCount} />
            </span>
          </Link>
          <AccountMenu />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
      <BackToTop />
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 backdrop-blur-md lg:hidden">
        {bottom.map(({ to, key, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="flex flex-col items-center gap-1 py-2 text-[10px] text-muted-foreground data-[status=active]:text-primary"
          >
            <span className="relative">
              <Icon className="size-5" />
              <span className="absolute -right-3 -top-1">
                <PendingBadge count={counts[to]} />
              </span>
            </span>
            <span className="max-w-full truncate px-1">{t(key)}</span>
          </Link>
        ))}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="flex flex-col items-center gap-1 py-2 text-[10px] text-muted-foreground">
            <Menu className="size-5" />
            {t("nav.more")}
          </SheetTrigger>
          <SheetContent side="right" className="w-72 bg-sidebar">
            <SheetHeader>
              <SheetTitle className="text-gold">{t("nav.menu")}</SheetTitle>
            </SheetHeader>
            <div className="px-2">
              <NavLinks counts={counts} onNavigate={() => setOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </div>
  );
}
