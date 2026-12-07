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

export function PageHeader({
  title,
  subtitle,
  image,
  children,
  onTitleClick,
}: {
  title: string;
  subtitle?: string;
  image?: string;
  children?: ReactNode;
  onTitleClick?: () => void;
}) {
  const { pathname } = useLocation();
  const HeaderIcon =
    pathname === "/"
      ? Landmark
      : pathname === "/wall"
        ? MessagesSquare
        : pathname.startsWith("/newsletters")
          ? ScrollText
          : pathname === "/membership"
            ? Gem
            : pathname.startsWith("/members")
              ? Users
              : pathname === "/events"
                ? Calendar
                : pathname === "/gallery"
                  ? Images
                  : pathname === "/shop"
                    ? ShoppingCart
                    : pathname === "/oracle"
                      ? ClipboardList
                      : pathname === "/notifications"
                        ? Bell
                        : pathname === "/ellene"
                          ? Crown
                          : pathname.startsWith("/admin")
                            ? Shield
                            : null;
  if (image) {
    return (
      <section className="relative mb-8 overflow-hidden rounded-xl gold-frame">
        <img src={image} alt="" className="h-48 w-full object-cover sm:h-60" fetchPriority="high" />
        <div className="absolute inset-0 bg-veil" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
          <h1 className="flex items-center gap-3 text-3xl font-bold text-gold sm:text-4xl">
            {HeaderIcon && (
              <HeaderIcon aria-hidden="true" className="size-7 shrink-0 text-primary sm:size-8" />
            )}
            {onTitleClick ? (
              <button
                type="button"
                className="cursor-pointer text-left transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                onClick={onTitleClick}
              >
                {title}
              </button>
            ) : (
              title
            )}
          </h1>
          {subtitle && (
            <p className="mt-1 max-w-2xl text-sm text-foreground/80 sm:text-base">{subtitle}</p>
          )}
          {children}
        </div>
      </section>
    );
  }
  return (
    <div className="mb-6">
      <h1 className="flex items-center gap-3 text-3xl font-bold text-gold">
        {HeaderIcon && <HeaderIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />}
        {onTitleClick ? (
          <button
            type="button"
            className="cursor-pointer text-left transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onTitleClick}
          >
            {title}
          </button>
        ) : (
          title
        )}
      </h1>
      {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
      {children}
    </div>
  );
}
