import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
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
import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/mh/confirmation-context";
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

function Profile() {
  const { id } = Route.useParams();
  const { t, getMember, state, me, refresh } = useStore();
  const confirm = useConfirmAction();
  const m = getMember(id);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ displayName: "", username: "", bio: "" });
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
  const save = async () => {
    if (!form.displayName.trim() || !form.username.trim()) return;
    if (!(await confirm())) return;
    try {
      await api.patch("/members/me", {
        displayName: form.displayName.trim(),
        username: form.username.trim().replace(/^@/, ""),
        bio: form.bio.trim(),
      });
      await refresh();
      setOpen(false);
      toast.success(t("profile.saved"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    }
  };
  return (
    <div className="mx-auto max-w-3xl">
      <div className="overflow-hidden rounded-xl gold-frame">
        <img
          src={m.cover}
          alt=""
          fetchPriority="high"
          className="h-44 w-full object-cover sm:h-56"
        />
      </div>
      <div className="-mt-12 px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Avatar member={m} size="xl" />
          {isMe && (
            <Button
              variant="outline"
              onClick={() => {
                setForm({ displayName: m.displayName, username: m.username, bio: m.bio });
                setOpen(true);
              }}
            >
              <Pencil /> {t("profile.edit")}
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
        <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl border border-border bg-card p-4 text-sm">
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
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("profile.editTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="dn">{t("profile.displayName")}</Label>
              <Input
                id="dn"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                maxLength={50}
              />
            </div>
            <div>
              <Label htmlFor="un">{t("profile.username")}</Label>
              <Input
                id="un"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                maxLength={30}
              />
            </div>
            <div>
              <Label htmlFor="bio">{t("profile.bio")}</Label>
              <Textarea
                id="bio"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                maxLength={280}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} className="bg-gold">
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
