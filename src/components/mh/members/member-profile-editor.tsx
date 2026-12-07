import type { RefObject } from "react";
import type { Member } from "@/data/types";
import type { StoreContextValue } from "@/lib/store-context";
import { CountrySelect } from "@/components/mh/members/country-select";
import { ProfileImage } from "@/components/mh/members/profile-image";
import { Avatar } from "@/components/mh/members/avatar";
import { Button } from "@/components/ui/button";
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

export type ProfileForm = { displayName: string; username: string; bio: string; country: string };

export function MemberProfileEditor({
  member,
  open,
  onOpenChange,
  form,
  setForm,
  avatar,
  setAvatar,
  banner,
  setBanner,
  onAvatarBusy,
  onBannerBusy,
  loadingAvatar,
  loadingBanner,
  saving,
  titleRef,
  t,
  onSave,
}: {
  member: Member;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: ProfileForm;
  setForm: (form: ProfileForm) => void;
  avatar: HTMLCanvasElement | null;
  setAvatar: (value: HTMLCanvasElement | null) => void;
  banner: HTMLCanvasElement | null;
  setBanner: (value: HTMLCanvasElement | null) => void;
  onAvatarBusy: (busy: boolean) => void;
  onBannerBusy: (busy: boolean) => void;
  loadingAvatar: boolean;
  loadingBanner: boolean;
  saving: boolean;
  titleRef: RefObject<HTMLHeadingElement | null>;
  t: StoreContextValue["t"];
  onSave: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!saving) onOpenChange(value);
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
              onChange={(event) => setForm({ ...form, displayName: event.target.value })}
              maxLength={50}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="un">{t("profile.username")}</Label>
            <Input
              id="un"
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value })}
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
            current={member.avatar ?? null}
            fallback={<Avatar member={member} size="lg" preview={false} />}
            kind="avatar"
            onChange={setAvatar}
            onBusy={onAvatarBusy}
          />
          <ProfileImage
            current={member.cover}
            kind="banner"
            onChange={setBanner}
            onBusy={onBannerBusy}
          />
          <div className="sm:col-span-full">
            <Label htmlFor="bio">{t("profile.bio")}</Label>
            <Textarea
              id="bio"
              value={form.bio}
              onChange={(event) => setForm({ ...form, bio: event.target.value })}
              maxLength={280}
            />
          </div>
        </div>
        <DialogFooter className="flex-row justify-end gap-2">
          <Button variant="ghost" disabled={saving} onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={onSave}
            disabled={loadingAvatar || loadingBanner || saving || !form.country.trim()}
            className="bg-gold"
          >
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
