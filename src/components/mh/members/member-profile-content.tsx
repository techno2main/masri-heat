import type { Member, Post } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { fmtDate } from "@/lib/format";
import {
  Avatar,
  BadgeChip,
  MemberName,
  PostCard,
  RoleBadge,
  SectionTitle,
} from "@/components/mh/layout/ui";
import { MediaPreview } from "@/components/mh/media/media-preview";
import { Button } from "@/components/ui/button";
import { Pencil, ShieldCheck } from "lucide-react";

export function MemberProfileContent({
  member,
  posts,
  badges,
  lang,
  isMe,
  canEditOther,
  canEditBadges,
  loadingStaffEdit,
  t,
  onEdit,
  onEditBadges,
}: {
  member: Member;
  posts: Post[];
  badges: string[];
  lang: string;
  isMe: boolean;
  canEditOther: boolean;
  canEditBadges: boolean;
  loadingStaffEdit: boolean;
  t: StoreContextValue["t"];
  onEdit: () => void;
  onEditBadges: () => void;
}) {
  return (
    <>
      <div className="overflow-hidden rounded-xl gold-frame">
        <MediaPreview
          src={member.cover}
          alt=""
          fetchPriority="high"
          loading="eager"
          className="h-44 w-full sm:h-56"
        />
      </div>
      <div className="-mt-12 px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Avatar member={member} size="xl" />
          {isMe && (
            <Button variant="outline" onClick={onEdit}>
              <Pencil /> {t("profile.edit")}
            </Button>
          )}
          {canEditOther && (
            <Button variant="outline" disabled={loadingStaffEdit} onClick={onEdit}>
              <Pencil /> {loadingStaffEdit ? t("common.loading") : t("profile.editMember")}
            </Button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">
            <MemberName member={member} />
          </h1>
          <RoleBadge member={member} />
        </div>
        <div className="text-xs text-muted-foreground sm:text-sm">@{member.username}</div>
        <p className="mt-3 text-foreground/90">{member.bio}</p>
        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-border bg-card p-3 text-xs sm:gap-3 sm:p-4 sm:text-sm">
          <div className="min-w-0">
            <dt className="text-[10px] text-muted-foreground sm:text-xs">{t("profile.country")}</dt>
            <dd className="wrap-break-word">{member.country}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] text-muted-foreground sm:text-xs">{t("profile.joined")}</dt>
            <dd>{fmtDate(member.joinedAt, lang)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] text-muted-foreground sm:text-xs">{t("profile.posts")}</dt>
            <dd>{member.postsCount}</dd>
          </div>
        </dl>
        {(badges.length > 0 || canEditBadges) && (
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                {t("profile.badges")}
              </div>
              {canEditBadges && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={loadingStaffEdit}
                  onClick={onEditBadges}
                >
                  <Pencil /> {t("profile.editBadges")}
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {badges.map((badge) => (
                <BadgeChip key={badge} id={badge} />
              ))}
            </div>
          </div>
        )}
        {isMe && (
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 text-accent" />
            {t("profile.privacy")}
          </p>
        )}
        <div className="mt-8">
          <SectionTitle>{t("profile.activity")}</SectionTitle>
          {posts.length === 0 ? (
            <p className="text-muted-foreground">{t("profile.noActivity")}</p>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
