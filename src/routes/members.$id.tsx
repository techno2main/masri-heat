import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { CountrySelect } from "@/components/mh/country-select";
import { ProfileImage } from "@/components/mh/profile-image";
import { Pencil, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { fmtDate, pageHead } from "@/lib/format";
import {
  Avatar,
  BadgeChip,
  MemberName,
  PostCard,
  RoleBadge,
  SectionTitle,
} from "@/components/mh/ui";
import { MediaPreview } from "@/components/mh/media-preview";
import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/mh/confirmation-context";
import { MemberEditDialog, type AdminMember } from "@/components/mh/member-edit-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

async function uploadCrop(canvas: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Image encoding failed"))),
      "image/jpeg",
      0.88,
    ),
  );
  const data = new FormData();
  data.append("file", blob, name + ".jpg");
  return (await api.form<{ id: string }>("/media", data)).id;
}

function Profile() {
  const { id } = Route.useParams();
  const { t, getMember, state, me, refresh, isAdmin, role } = useStore();
  const confirm = useConfirmAction();
  const m = getMember(id);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ displayName: "", username: "", bio: "", country: "" });
  const [avatar, setAvatar] = useState<HTMLCanvasElement | null>(null);
  const [banner, setBanner] = useState<HTMLCanvasElement | null>(null);
  const [loadingAvatar, setLoadingAvatar] = useState(false);
  const [loadingBanner, setLoadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [staffEdit, setStaffEdit] = useState<AdminMember | null>(null);
  const [badgeCatalog, setBadgeCatalog] = useState<string[]>([]);
  const [loadingStaffEdit, setLoadingStaffEdit] = useState(false);
  if (!m)
    return (
      <div className="py-20 text-center">
        <p className="text-muted-foreground">{t("profile.notFound")}</p>
        <Link to="/members" className="mt-3 inline-block text-primary">
          {t("nav.members")}
        </Link>
      </div>
    );
  const posts = state.posts.filter((p) => p.authorId === m.id);
  const isMe = me?.id === m.id;
  const canEditOther =
    isAdmin && !isMe && m.role !== "ellene" && !(role === "ellene" && m.role === "admin");
  const openStaffEditor = async () => {
    setLoadingStaffEdit(true);
    try {
      const [member, catalog] = await Promise.all([
        api.get<AdminMember>(`/admin/members/${encodeURIComponent(m.id)}`),
        api.get<string[]>("/admin/badges"),
      ]);
      setStaffEdit(member);
      setBadgeCatalog(catalog);
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setLoadingStaffEdit(false);
    }
  };
  const save = async () => {
    if (!form.displayName.trim() || !form.country.trim() || saving || !form.username.trim()) return;
    if (!(await confirm())) return;
    setSaving(true);
    try {
      const avatarMediaId = avatar ? await uploadCrop(avatar, "avatar") : undefined;
      const coverMediaId = banner ? await uploadCrop(banner, "banner") : undefined;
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
      <div className="overflow-hidden rounded-xl gold-frame">
        <MediaPreview
          src={m.cover}
          alt=""
          fetchPriority="high"
          loading="eager"
          className="h-44 w-full sm:h-56"
        />
      </div>
      <div className="-mt-12 px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Avatar member={m} size="xl" />
          {isMe && (
            <Button
              variant="outline"
              onClick={() => {
                setForm({
                  displayName: m.displayName,
                  username: m.username,
                  bio: m.bio,
                  country: m.country,
                });
                setBanner(null);
                setAvatar(null);
                setLoadingAvatar(false);
                setLoadingBanner(false);
                setOpen(true);
              }}
            >
              <Pencil /> {t("profile.edit")}
            </Button>
          )}
          {canEditOther && (
            <Button
              variant="outline"
              disabled={loadingStaffEdit}
              onClick={() => void openStaffEditor()}
            >
              <Pencil /> {loadingStaffEdit ? t("common.loading") : t("profile.editMember")}
            </Button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">
            <MemberName member={m} />
          </h1>
          <RoleBadge member={m} />
        </div>
        <div className="text-sm text-muted-foreground">@{m.username}</div>
        <p className="mt-3 text-foreground/90">{m.bio}</p>
        <dl className="mt-4 grid gap-3 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">{t("profile.country")}</dt>
            <dd>{m.country}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("profile.joined")}</dt>
            <dd>{fmtDate(m.joinedAt, state.lang)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("profile.posts")}</dt>
            <dd>{m.postsCount + 0}</dd>
          </div>
        </dl>
        {m.badges.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
              {t("profile.badges")}
            </div>
            <div className="flex flex-wrap gap-2">
              {m.badges.map((b) => (
                <BadgeChip key={b} id={b} />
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
              {posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          )}
        </div>
      </div>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!saving) setOpen(value);
        }}
      >
        <DialogContent
          className="max-h-[94dvh] w-[calc(100%-1rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 p-4 sm:max-w-3xl sm:p-5 lg:max-w-4xl"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            titleRef.current?.focus({ preventScroll: true });
          }}
        >
          <DialogHeader>
            <DialogTitle ref={titleRef} tabIndex={-1} className="outline-none">
              {t("profile.editTitle")}
            </DialogTitle>
          </DialogHeader>
          <div className="grid min-h-0 min-w-0 content-start gap-3 overflow-y-auto overscroll-contain px-1 py-1 sm:grid-cols-6 [&>div]:min-w-0">
            <div className="sm:col-span-2">
              <Label htmlFor="dn">{t("profile.displayName")}</Label>
              <Input
                id="dn"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                maxLength={50}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="un">{t("profile.username")}</Label>
              <Input
                id="un"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                maxLength={30}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="country">{t("profile.country")}</Label>
              <CountrySelect
                value={form.country}
                onChange={(country) => setForm({ ...form, country })}
              />
            </div>
            <ProfileImage
              current={m.avatar ?? null}
              fallback={<Avatar member={m} size="lg" />}
              kind="avatar"
              onChange={setAvatar}
              onBusy={setLoadingAvatar}
            />
            <ProfileImage
              current={m.cover}
              kind="banner"
              onChange={setBanner}
              onBusy={setLoadingBanner}
            />
            <div className="sm:col-span-full">
              <Label htmlFor="bio">{t("profile.bio")}</Label>
              <Textarea
                id="bio"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                maxLength={280}
              />
            </div>
          </div>
          <DialogFooter className="flex-row justify-end gap-2">
            <Button variant="ghost" disabled={saving} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={save}
              disabled={loadingAvatar || loadingBanner || saving || !form.country.trim()}
              className="bg-gold"
            >
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
