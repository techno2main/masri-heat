import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { TranslationKey } from "@/i18n/en";
import type { AdminMember } from "@/components/mh/members/member-edit-dialog";
import { api, apiErrorText } from "@/lib/api/client";

export function useAdminMemberCreation(
  t: (key: TranslationKey) => string,
  setMembers: (action: (members: AdminMember[]) => AdminMember[]) => void,
) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"choose" | "create" | "created">("choose");
  const [member, setMember] = useState({ name: "", email: "", country: "" });
  const [setupLink, setSetupLink] = useState("");
  const [creating, setCreating] = useState(false);
  const createMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const result = await api.post<{ member: AdminMember; resetToken: string }>("/admin/members", {
        name: member.name.trim(),
        email: member.email.trim(),
        country: member.country.trim(),
      });
      setMembers((current) =>
        [...current, result.member].sort((a, b) => {
          const order = (item: AdminMember) =>
            item.role === "ellene" ? 0 : item.role === "admin" ? 1 : 2;
          return order(a) - order(b) || a.displayName.localeCompare(b.displayName);
        }),
      );
      setSetupLink(
        `${window.location.origin}/reset-password?token=${encodeURIComponent(result.resetToken)}`,
      );
      setStep("created");
      toast.success(t("admin.memberCreated"));
    } catch (error) {
      toast.error(apiErrorText(t, error));
    } finally {
      setCreating(false);
    }
  };
  const close = () => {
    setOpen(false);
    setStep("choose");
    setMember({ name: "", email: "", country: "" });
    setSetupLink("");
  };
  return {
    open,
    setOpen,
    step,
    setStep,
    member,
    setMember,
    setupLink,
    setSetupLink,
    creating,
    createMember,
    close,
  };
}
