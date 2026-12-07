import type { Dispatch, FormEvent, SetStateAction } from "react";
import type { TranslationKey } from "@/i18n/en";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KeyRound, Pencil, UserPlus } from "lucide-react";

export function AdminMemberCreateDialog(p: {
  open: boolean;
  setOpen: (open: boolean) => void;
  step: "choose" | "create" | "created";
  setStep: (step: "choose" | "create" | "created") => void;
  member: { name: string; email: string; country: string };
  setMember: Dispatch<SetStateAction<{ name: string; email: string; country: string }>>;
  setupLink: string;
  setSetupLink: (link: string) => void;
  creating: boolean;
  t: (key: TranslationKey) => string;
  onCreate: (event: FormEvent<HTMLFormElement>) => void;
  onInvite: () => void;
}) {
  return (
    <Dialog
      open={p.open}
      onOpenChange={(open) => {
        p.setOpen(open);
        if (!open) {
          p.setStep("choose");
          p.setMember({ name: "", email: "", country: "" });
          p.setSetupLink("");
        }
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {p.step === "choose"
              ? p.t("admin.addMemberTitle")
              : p.step === "create"
                ? p.t("admin.createMember")
                : p.t("admin.memberCreated")}
          </DialogTitle>
          <DialogDescription>
            {p.step === "choose"
              ? p.t("admin.addMemberDescription")
              : p.step === "create"
                ? p.t("admin.createMemberHelp")
                : p.t("admin.setupLinkExpires")}
          </DialogDescription>
        </DialogHeader>
        {p.step === "choose" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              variant="outline"
              className="h-auto min-h-20 justify-start whitespace-normal p-4 text-left"
              onClick={p.onInvite}
            >
              <UserPlus className="mr-3 size-5 shrink-0" />
              <span>{p.t("admin.inviteMember")}</span>
            </Button>
            <Button
              className="h-auto min-h-20 justify-start whitespace-normal p-4 text-left"
              onClick={() => p.setStep("create")}
            >
              <Pencil className="mr-3 size-5 shrink-0" />
              <span>{p.t("admin.createMember")}</span>
            </Button>
          </div>
        )}
        {p.step === "create" && (
          <form className="space-y-4" onSubmit={p.onCreate}>
            <div className="space-y-2">
              <Label htmlFor="new-member-name">{p.t("join.name")}</Label>
              <Input
                id="new-member-name"
                autoComplete="name"
                maxLength={50}
                required
                value={p.member.name}
                onChange={(event) =>
                  p.setMember((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-member-email">{p.t("join.email")}</Label>
              <Input
                id="new-member-email"
                type="email"
                autoComplete="email"
                maxLength={190}
                required
                value={p.member.email}
                onChange={(event) =>
                  p.setMember((current) => ({ ...current, email: event.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-member-country">{p.t("join.country")}</Label>
              <Input
                id="new-member-country"
                maxLength={60}
                required
                value={p.member.country}
                onChange={(event) =>
                  p.setMember((current) => ({ ...current, country: event.target.value }))
                }
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => p.setStep("choose")}>
                {p.t("common.cancel")}
              </Button>
              <Button type="submit" disabled={p.creating}>
                {p.creating ? p.t("common.loading") : p.t("admin.createMember")}
              </Button>
            </DialogFooter>
          </form>
        )}
        {p.step === "created" && (
          <div className="space-y-3">
            <Label htmlFor="member-setup-link">{p.t("admin.setupLink")}</Label>
            <Input
              id="member-setup-link"
              readOnly
              value={p.setupLink}
              onFocus={(event) => event.target.select()}
            />
            <Button
              className="w-full"
              onClick={() =>
                void navigator.clipboard.writeText(p.setupLink).then(
                  () => toast.success(p.t("admin.setupLinkCopied")),
                  () => toast.error(p.t("error.server")),
                )
              }
            >
              <KeyRound className="mr-2 size-4" />
              {p.t("admin.copySetupLink")}
            </Button>
            <DialogFooter>
              <Button onClick={() => p.setOpen(false)}>{p.t("common.close")}</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
