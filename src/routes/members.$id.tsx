import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import type { Member } from "@/data/types";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";
import { MemberEditDialog, type AdminMember } from "@/components/mh/members/member-edit-dialog";
import { MemberProfileContent } from "@/components/mh/members/member-profile-content";
import {
  MemberProfileEditor,
  type ProfileForm,
} from "@/components/mh/members/member-profile-editor";
import { uploadProfileCrop } from "@/components/mh/members/profile-media-upload";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/members/$id")({
  head: () => ({
    ...pageHead("Member profile", "A member of the MASRI HEAT community."),
    meta: [
      ...pageHead("Member profile", "A member of the MASRI HEAT community.").meta,
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { id } = Route.useParams();
  const { t, members, posts, activeBadgeCatalog, lang, me, refresh, isAdmin, role } = useStore(
    (store) => ({
      t: store.t,
      members: store.members,
      posts: store.state.posts,
      activeBadgeCatalog: store.state.badgeCatalog,
      lang: store.state.lang,
      me: store.me,
      refresh: store.refresh,
      isAdmin: store.isAdmin,
      role: store.role,
    }),
  );
  const confirm = useConfirmAction();
  const member = members.find((item) => item.id === id);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ProfileForm>({
    displayName: "",
    username: "",
    bio: "",
    country: "",
  });
  const [avatar, setAvatar] = useState<HTMLCanvasElement | null>(null);
  const [banner, setBanner] = useState<HTMLCanvasElement | null>(null);
  const [loadingAvatar, setLoadingAvatar] = useState(false);
  const [loadingBanner, setLoadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [staffEdit, setStaffEdit] = useState<AdminMember | null>(null);
  const [badgeCatalog, setBadgeCatalog] = useState<string[]>([]);
  const [loadingStaffEdit, setLoadingStaffEdit] = useState(false);

  if (!member)
    return (
      <div className="py-20 text-center">
        <p className="text-muted-foreground">{t("profile.notFound")}</p>
        <Link to="/members" className="mt-3 inline-block text-primary">
          {t("nav.members")}
        </Link>
      </div>
    );

  const memberPosts = posts.filter((post) => post.authorId === member.id);
  const activeBadgeCodes = new Set(
    activeBadgeCatalog.filter((badge) => badge.active).map((badge) => badge.code),
  );
  const profileBadges = member.badges.filter(
    (badge) =>
      (activeBadgeCatalog.length === 0 || activeBadgeCodes.has(badge)) &&
      !(member.username.toLowerCase() === "tys8njackson" && badge === "architect"),
  );
  const isMe = me?.id === member.id;
  const canEditBadges = isMe && isAdmin;
  const canEditOther =
    isAdmin && !isMe && (role === "admin" || (member.role !== "ellene" && member.role !== "admin"));

  const openStaffEditor = async () => {
    setLoadingStaffEdit(true);
    try {
      const [profile, catalog] = await Promise.all([
        api.get<AdminMember>(`/admin/members/${encodeURIComponent(member.id)}`),
        api.get<string[]>("/admin/badges"),
      ]);
      setStaffEdit(profile);
      setBadgeCatalog(catalog);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setLoadingStaffEdit(false);
    }
  };
  const beginProfileEdit = () => {
    setForm({
      displayName: member.displayName,
      username: member.username,
      bio: member.bio,
      country: member.country,
    });
    setBanner(null);
    setAvatar(null);
    setLoadingAvatar(false);
    setLoadingBanner(false);
    setOpen(true);
  };
  const save = async () => {
    if (!form.displayName.trim() || !form.country.trim() || saving || !form.username.trim()) return;
    if (!(await confirm())) return;
    setSaving(true);
    try {
      const avatarMediaId = avatar ? await uploadProfileCrop(avatar, "avatar") : undefined;
      const coverMediaId = banner ? await uploadProfileCrop(banner, "banner") : undefined;
      await api.patch("/members/me", {
        displayName: form.displayName.trim(),
        username: form.username.trim().replace(/^@/, ""),
        bio: form.bio.trim(),
        country: form.country.trim(),
        avatarMediaId,
        coverMediaId,
      });
      await refresh();
      setOpen(false);
      toast.success(t("profile.saved"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <MemberProfileContent
        member={member}
        posts={memberPosts}
        badges={profileBadges}
        lang={lang}
        isMe={isMe}
        canEditOther={canEditOther}
        canEditBadges={canEditBadges}
        loadingStaffEdit={loadingStaffEdit}
        t={t}
        onEdit={isMe ? beginProfileEdit : () => void openStaffEditor()}
        onEditBadges={() => void openStaffEditor()}
      />
      {isMe && (
        <MemberProfileEditor
          member={member}
          open={open}
          onOpenChange={setOpen}
          form={form}
          setForm={setForm}
          avatar={avatar}
          setAvatar={setAvatar}
          banner={banner}
          setBanner={setBanner}
          onAvatarBusy={setLoadingAvatar}
          onBannerBusy={setLoadingBanner}
          loadingAvatar={loadingAvatar}
          loadingBanner={loadingBanner}
          saving={saving}
          titleRef={titleRef}
          t={t}
          onSave={() => void save()}
        />
      )}
      {staffEdit && (role === "admin" || role === "ellene") && (
        <MemberEditDialog
          key={`profile-${staffEdit.id}`}
          member={staffEdit}
          badgeCatalog={badgeCatalog}
          actorRole={role}
          mode="profile"
          open
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setStaffEdit(null);
          }}
          onSaved={(updated) => {
            setStaffEdit(updated);
            void refresh();
          }}
        />
      )}
    </div>
  );
}
