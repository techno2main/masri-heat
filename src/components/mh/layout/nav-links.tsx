import { PendingBadge } from "@/components/mh/notifications/pending-badge";
import { useNavigationStore } from "@/lib/store/navigation/navigation-store";
import { Link } from "@tanstack/react-router";
import type { TranslationKey } from "@/i18n/en";
import { NAV, type NavItem } from "./nav-items";
import {
  Bell,
  Calendar,
  ClipboardList,
  Crown,
  Gem,
  Home,
  Images,
  Landmark,
  MessagesSquare,
  ScrollText,
  Shield,
  ShoppingCart,
  Users,
} from "lucide-react";

function NavSeparator({ icon: Icon }: { icon: typeof Home }) {
  return (
    <div aria-hidden="true" className="mx-3 my-2 flex items-center gap-2">
      <span className="h-px flex-1 bg-linear-to-r from-transparent via-primary/60 to-primary/20" />
      <Icon className="size-3 text-primary" />
      <span className="h-px flex-1 bg-linear-to-l from-transparent via-primary/60 to-primary/20" />
    </div>
  );
}

export function NavLinks({
  counts,
  onNavigate,
}: {
  counts: Record<string, number>;
  onNavigate?: () => void;
}) {
  const { t, isAdmin } = useNavigationStore((store) => ({ t: store.t, isAdmin: store.isAdmin }));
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
