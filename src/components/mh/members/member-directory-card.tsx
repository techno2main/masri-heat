import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import type { Member } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { Avatar, MemberName, RoleBadge } from "@/components/mh/layout/ui";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MemberDirectoryCard({
  member,
  isSelf,
  updating,
  onToggle,
  t,
}: {
  member: Member;
  isSelf: boolean;
  updating: boolean;
  onToggle: (member: Member) => void;
  t: StoreContextValue["t"];
}) {
  const isArtist = member.role === "ellene";
  const isAdmin = member.role === "admin";
  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary/60",
        isSelf && "border-primary ring-2 ring-primary/40",
        !isSelf && isArtist && "border-accent/70 ring-1 ring-accent/30",
        !isSelf && !isArtist && isAdmin && "border-sky-500/60 ring-1 ring-sky-500/20",
        !isSelf && !isArtist && !isAdmin && "border-border",
      )}
    >
      <div className="relative">
        <MediaPreview
          src={member.cover}
          alt=""
          className="h-20 w-full opacity-70 transition-opacity group-hover:opacity-100"
          mediaClassName="object-cover"
          hideIcon
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {isSelf && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
              {t("members.you")}
            </span>
          )}
          {!isSelf && isArtist && (
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
              {t("members.artist")}
            </span>
          )}
          {!isSelf && isAdmin && (
            <span className="rounded-full bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">
              {t("members.admin")}
            </span>
          )}
        </div>
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="absolute right-2 top-2 rounded-full bg-background/90"
          aria-label={t(member.isFavorite ? "members.removeFavorite" : "members.addFavorite", {
            name: member.displayName,
          })}
          aria-pressed={member.isFavorite === true}
          disabled={isSelf || updating}
          onClick={() => onToggle(member)}
        >
          <Star className={cn("size-4", member.isFavorite && "fill-current text-primary")} />
        </Button>
      </div>
      <Link to="/members/$id" params={{ id: member.id }} className="block px-4 pb-4">
        <div className="-mt-7">
          <Avatar member={member} size="lg" />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-semibold">
            <MemberName member={member} />
          </span>
          <RoleBadge member={member} showMemberRole />
        </div>
        <div className="text-xs text-muted-foreground">
          @{member.username} · {member.country}
        </div>
        <p className="mt-2 line-clamp-2 text-sm text-foreground/80">{member.bio}</p>
      </Link>
    </article>
  );
}
