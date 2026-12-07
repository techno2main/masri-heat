import type { TranslationKey } from "@/i18n/en";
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
export type NavItem = {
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

export const NAV: NavItem[] = [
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
export const PUBLIC = ["/login", "/join", "/reset-password"];
