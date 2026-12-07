import { EmojiPicker } from "@/components/mh/community/emoji-picker";
import { Link, useLocation } from "@tanstack/react-router";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bell,
  Calendar,
  Crop,
  ClipboardList,
  Crown,
  Gem,
  Heart,
  Images,
  Landmark,
  MessageCircle,
  MessagesSquare,
  ScrollText,
  Shield,
  ShoppingCart,
  Send,
  Users,
} from "lucide-react";
import type { Member, Post } from "@/data/types";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDate, genderMark } from "@/lib/format";
import { cn } from "@/lib/utils";
import { badgeLabel } from "@/lib/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TranslationKey } from "@/i18n/en";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { MediaPreview } from "@/components/mh/media/media-preview";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

export function RoleBadge({
  member,
  showMemberRole = false,
}: {
  member: Member;
  showMemberRole?: boolean;
}) {
  const { t, lang, badgeCatalog } = useStore((store) => ({
    t: store.t,
    lang: store.state.lang,
    badgeCatalog: store.state.badgeCatalog,
  }));
  const badgeRole =
    member.role === "admin" || member.role === "ellene"
      ? member.role
      : member.role === "premium" || member.premiumSubscription || member.premiumOverride
        ? "premium"
        : "member";
  const architectIsActive = badgeCatalog.some(
    (badge) => badge.code === "architect" && badge.active,
  );
  if (badgeRole === "member" && !showMemberRole) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        badgeRole === "ellene"
          ? "bg-gold text-primary-foreground"
          : badgeRole === "admin"
            ? "border border-sky-500/60 text-sky-300"
            : badgeRole === "premium"
              ? "border border-primary/50 text-primary"
              : "border border-border text-muted-foreground",
      )}
    >
      {badgeRole === "ellene" && <BadgeCheck className="size-3" />}
      {badgeRole === "admin" &&
      member.username.toLowerCase() === "tys8njackson" &&
      architectIsActive
        ? badgeLabel("architect", lang, badgeCatalog, t)
        : t(`role.${badgeRole}`)}
    </span>
  );
}
