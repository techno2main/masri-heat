import { Link, useNavigate } from "@tanstack/react-router";
import { Sparkles, LogOut, UserRound } from "lucide-react";
import { useNavigationStore } from "@/lib/store/navigation/navigation-store";
import { Avatar, MemberName } from "@/components/mh/layout/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <Sparkles className="size-5 text-primary" />
      <span className="whitespace-nowrap font-display text-base font-bold tracking-[0.18em] text-gold sm:text-lg">
        MASRI HEAT
      </span>
    </Link>
  );
}

export function AccountMenu() {
  const { me, t, logout } = useNavigationStore((store) => ({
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
