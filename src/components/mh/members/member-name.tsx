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

export function MemberName({ member }: { member: Pick<Member, "displayName" | "gender"> }) {
  return (
    <>
      {genderMark(member)}
      <span className="uppercase">{member.displayName}</span>
    </>
  );
}
