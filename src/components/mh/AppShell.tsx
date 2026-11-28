import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  Calendar,
  Crown,
  Gem,
  Home,
  Images,
  LogOut,
  Menu,
  MessagesSquare,
  ScrollText,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Users,
  Vote,
  UserRound,
  Repeat,
} from "lucide-react";
import { useStore } from "@/lib/store-context";
import { NOTIFICATIONS, DEMO_ACCOUNTS } from "@/data/mock";
import type { TranslationKey } from "@/i18n/en";
import { Avatar, MemberName } from "./ui";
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

type NavItem = {
  to:
    | "/"
    | "/wall"
    | "/members"
    | "/events"
    | "/newsletters"
    | "/ellene"
    | "/sanctuary"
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
  { to: "/", key: "nav.home", icon: Home },
  { to: "/wall", key: "nav.wall", icon: MessagesSquare },
  { to: "/members", key: "nav.members", icon: Users },
  { to: "/events", key: "nav.events", icon: Calendar },
  { to: "/newsletters", key: "nav.newsletters", icon: ScrollText },
  { to: "/ellene", key: "nav.ellene", icon: Star },
  { to: "/sanctuary", key: "nav.sanctuary", icon: Crown },
  { to: "/gallery", key: "nav.gallery", icon: Images },
  { to: "/oracle", key: "nav.oracle", icon: Vote },
  { to: "/shop", key: "nav.shop", icon: ShoppingBag },
  { to: "/notifications", key: "nav.notifications", icon: Bell },
  { to: "/membership", key: "nav.membership", icon: Gem },
];
const PUBLIC = ["/login", "/join"];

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
  const { me, t, update } = useStore();
  const navigate = useNavigate();
  if (!me) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("nav.profile")}
        className="rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Avatar member={me} size="sm" />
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
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          <Repeat className="mr-1 inline size-3" />
          {t("account.switch")}
        </DropdownMenuLabel>
        {(Object.entries(DEMO_ACCOUNTS) as [keyof typeof DEMO_ACCOUNTS, string][]).map(
          ([role, id]) => (
            <DropdownMenuItem key={role} onClick={() => update((s) => ({ ...s, accountId: id }))}>
              {t(`role.${role}`)}
            </DropdownMenuItem>
          ),
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            update((s) => ({ ...s, accountId: null }));
            navigate({ to: "/login" });
          }}
        >
          <LogOut /> {t("account.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t, isAdmin, unread } = { ...useStore(), unread: useUnread() };
  const items: NavItem[] = isAdmin
    ? [...NAV, { to: "/admin", key: "nav.admin", icon: Shield }]
    : NAV;
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map(({ to, key, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          onClick={onNavigate}
          activeOptions={{ exact: to === "/" }}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
        >
          <Icon className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t(key)}</span>
          {to === "/notifications" && unread > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
              {unread}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function useUnread() {
  const { state } = useStore();
  return NOTIFICATIONS.filter((n) => !state.read.includes(n.id)).length;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { hydrated, me, t } = useStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const unread = useUnread();
  const isPublic = PUBLIC.includes(pathname);

  useEffect(() => {
    if (hydrated && !me && !isPublic) navigate({ to: "/login", replace: true });
  }, [hydrated, me, isPublic, navigate]);

  if (isPublic) return <div className="min-h-screen">{children}</div>;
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
        <NavLinks />
        <p className="mt-auto px-2 text-[11px] leading-relaxed text-muted-foreground">
          {t("common.demo")}
        </p>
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
            {unread > 0 && (
              <span className="absolute right-1 top-1 size-2 rounded-full bg-primary" />
            )}
          </Link>
          <AccountMenu />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 backdrop-blur-md lg:hidden">
        {bottom.map(({ to, key, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="flex flex-col items-center gap-1 py-2 text-[10px] text-muted-foreground data-[status=active]:text-primary"
          >
            <Icon className="size-5" />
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
              <NavLinks onNavigate={() => setOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </div>
  );
}
