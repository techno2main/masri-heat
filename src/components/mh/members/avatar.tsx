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

export function Avatar({
  member,
  size = "md",
  preview = true,
}: {
  member: Pick<Member, "displayName" | "hue" | "official" | "avatar">;
  size?: "sm" | "md" | "lg" | "xl";
  preview?: boolean;
}) {
  const t = useStore((store) => store.t);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Display names may carry LIVE-style emoji decorations: keep letters and digits for initials.
  const words = member.displayName
    .replace(/[^\p{L}\p{N}\s_-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0] ?? "");
  const initials = (words.join("").slice(0, 2) || member.displayName.slice(0, 1)).toUpperCase();
  const dim = {
    sm: "size-9 text-xs",
    md: "size-11 text-sm",
    lg: "size-16 text-lg",
    xl: "size-24 text-2xl",
  }[size];
  return (
    <>
      <span
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold ring-1 ring-primary/40",
          dim,
          member.official && "ring-2 ring-primary",
        )}
        style={{
          background: `oklch(0.3 0.08 ${member.hue})`,
          color: `oklch(0.92 0.08 ${member.hue})`,
        }}
      >
        {member.avatar ? (
          <>
            <img
              src={member.avatar}
              alt=""
              draggable={false}
              className="size-full rounded-full object-cover"
            />
            {preview && (
              <MediaPreview
                src={member.avatar}
                alt={member.displayName}
                triggerOnly
                hideIcon
                stopClickPropagation
                className="absolute inset-0 size-full rounded-full bg-transparent"
              />
            )}
          </>
        ) : (
          <>
            {initials}
            {preview && (
              <button
                type="button"
                className="absolute inset-0 z-10 rounded-full bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`${t("media.openFull")}: ${member.displayName}`}
                title={`${t("media.openFull")}: ${member.displayName}`}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setPreviewOpen(true);
                }}
              />
            )}
          </>
        )}
      </span>
      {preview && !member.avatar && previewOpen && (
        <Dialog open onOpenChange={setPreviewOpen}>
          <DialogContent className="w-fit max-w-[calc(100vw-2rem)] border-border bg-background/95 p-5">
            <DialogTitle className="sr-only">{member.displayName}</DialogTitle>
            <div
              className="flex size-44 max-h-[60dvh] max-w-[60dvh] items-center justify-center rounded-full font-display text-6xl font-bold ring-2 ring-primary/50"
              style={{
                background: `oklch(0.3 0.08 ${member.hue})`,
                color: `oklch(0.92 0.08 ${member.hue})`,
              }}
              aria-hidden="true"
            >
              {initials}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
