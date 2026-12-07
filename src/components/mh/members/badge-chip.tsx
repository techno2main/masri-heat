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

export function BadgeChip({ id }: { id: string }) {
  const { t, lang, badgeCatalog } = useStore((store) => ({
    t: store.t,
    lang: store.state.lang,
    badgeCatalog: store.state.badgeCatalog,
  }));
  const badge = badgeCatalog.find((item) => item.code === id);
  if (badge && !badge.active) return null;
  return (
    <span className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-xs text-accent">
      {badgeLabel(id, lang, badgeCatalog, t)}
    </span>
  );
}
