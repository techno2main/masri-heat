import { needsEventResponse } from "@/lib/events";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  Bell,
  Calendar,
  ClipboardList,
  Crown,
  Gem,
  Home,
  Images,
  Landmark,
  LogOut,
  Menu,
  MessagesSquare,
  ScrollText,
  Shield,
  ShoppingCart,
  Sparkles,
  Users,
  UserRound,
} from "lucide-react";
import { useStore } from "@/lib/store-context";
import type { TranslationKey } from "@/i18n/en";
import { Avatar, MemberName } from "./ui";
import { PendingBadge } from "./pending-badge";
import { LangToggle } from "./LangToggle";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useHashHighlight } from "@/lib/use-hash-highlight";

type NavItem = {
  to:
    | "/"
    | "/wall"
    | "/members"
    | "/events"
    | "/newsletters"
    | "/ellene"
    | "/gallery"
    | "/oracle"
    | "/shop"
    | "/notifications"
    | "/membership"
    | "/admin";
  key: TranslationKey;
  icon: typeof Home;
};
const NAV: NavItem[] = [
  { to: "/", key: "nav.home", icon: Landmark },
  { to: "/wall", key: "nav.wall", icon: MessagesSquare },
  { to: "/newsletters", key: "nav.newsletters", icon: ScrollText },
  { to: "/members", key: "nav.members", icon: Users },
  { to: "/events", key: "nav.events", icon: Calendar },
  { to: "/gallery", key: "nav.gallery", icon: Images },
  { to: "/shop", key: "nav.shop", icon: ShoppingCart },
  { to: "/oracle", key: "nav.oracle", icon: ClipboardList },
  { to: "/notifications", key: "nav.notifications", icon: Bell },
  { to: "/membership", key: "nav.membership", icon: Gem },
  { to: "/ellene", key: "nav.ellene", icon: Crown },
];
const PUBLIC = ["/login", "/join", "/reset-password"];

function BackToTop() {
  const t = useStore((store) => store.t);
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);

  useEffect(() => {
    const updateVisibility = () => {
      const next = window.scrollY > 420;
      if (next === visibleRef.current) return;
      visibleRef.current = next;
      setVisible(next);
    };
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;
  return (
    <button
      type="button"
      aria-label={t("common.backToTop")}
      title={t("common.backToTop")}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed bottom-20 right-4 z-20 inline-flex size-11 items-center justify-center rounded-full border border-primary/30 bg-background/90 text-primary shadow-lg backdrop-blur transition hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:bottom-6"
    >
      <ArrowUp className="size-5" />
    </button>
  );
}

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <Sparkles className="size-5 text-primary" />
      <span className="whitespace-nowrap font-display text-base font-bold tracking-[0.18em] text-gold sm:text-lg">
        MASRI HEAT
      </span>
    </Link>
  );
}

function AccountMenu() {
  const { me, t, logout } = useStore((store) => ({
    me: store.me,
    t: store.t,
    logout: store.logout,
  }));
  const navigate = useNavigate();
  if (!me) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("nav.profile")}
        className="rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar member={me} size="sm" preview={false} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>
          <div className="text-xs text-muted-foreground">{t("account.signedInAs")}</div>
          <div className="truncate">
            <MemberName member={me} />
          </div>
          <div className="text-xs font-normal text-primary">{t(`role.${me.role}`)}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate({ to: "/members/$id", params: { id: me.id } })}>
          <UserRound /> {t("nav.profile")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            void logout().finally(() => navigate({ to: "/login" }));
          }}
        >
          <LogOut /> {t("account.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavSeparator({ icon: Icon }: { icon: typeof Home }) {
  return (
    <div aria-hidden="true" className="mx-3 my-2 flex items-center gap-2">
      <span className="h-px flex-1 bg-linear-to-r from-transparent via-primary/60 to-primary/20" />
      <Icon className="size-3 text-primary" />
      <span className="h-px flex-1 bg-linear-to-l from-transparent via-primary/60 to-primary/20" />
    </div>
  );
}

function NavLinks({
  counts,
  onNavigate,
}: {
  counts: Record<string, number>;
  onNavigate?: () => void;
}) {
  const { t, isAdmin } = useStore((store) => ({ t: store.t, isAdmin: store.isAdmin }));
  const items: NavItem[] = isAdmin
    ? [...NAV, { to: "/admin", key: "nav.admin", icon: Shield }]
    : NAV;
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map(({ to, key, icon: Icon }) => (
        <div key={to}>
          {to === "/membership" && <NavSeparator icon={Gem} />}
          {to === "/ellene" && <NavSeparator icon={Crown} />}
          {to === "/admin" && <NavSeparator icon={Shield} />}
          <Link
            to={to}
            onClick={onNavigate}
            activeOptions={{ exact: to === "/" }}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
          >
            <Icon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t(key)}</span>
            <PendingBadge count={counts[to]} />
          </Link>
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const {
    hydrated,
    me,
    t,
    unread,
    events,
    polls,
    sectionCounts,
    cart,
    isPremium,
    isAdmin,
    refreshNotificationCounts,
  } = useStore((store) => ({
    hydrated: store.hydrated,
    me: store.me,
    t: store.t,
    unread: store.state.unreadNotifications,
    events: store.state.events,
    polls: store.state.polls,
    sectionCounts: store.state.sectionCounts,
    cart: store.state.cart,
    isPremium: store.isPremium,
    isAdmin: store.isAdmin,
    refreshNotificationCounts: store.refreshNotificationCounts,
  }));
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useHashHighlight(hash, true, pathname);
  const pendingEventCount =
    events.length > 0
      ? events.filter((event) => needsEventResponse(event, isPremium)).length
      : Number(sectionCounts["/events"] ?? 0);
  const pendingAdminCount = isAdmin
    ? Number(sectionCounts["adminModeration"] ?? 0) + Number(sectionCounts["adminOrders"] ?? 0)
    : 0;
  const decreeCount = unread + pendingEventCount + pendingAdminCount;
  const counts: Record<string, number> = {
    ...sectionCounts,
    "/events": pendingEventCount,
    "/notifications": decreeCount,
    "/shop": (sectionCounts["/shop"] ?? 0) + cart.length,
    "/oracle":
      (sectionCounts["/oracle"] ?? 0) +
      polls.filter((p) => !p.closed && !p.myVote && Date.parse(p.closesAt) > Date.now()).length,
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
