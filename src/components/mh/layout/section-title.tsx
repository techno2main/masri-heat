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

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="flex min-w-0 items-center gap-3 text-lg font-semibold text-primary">
        <span className="h-px w-6 bg-primary/60" />
        {children}
      </h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
