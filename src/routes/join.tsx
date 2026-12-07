import { serviceFailure } from "@/lib/service-failure";
import { ErrorScreen } from "@/components/mh/feedback/error-screen";
import type { PageError } from "@/lib/error-page";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { useStore } from "@/lib/store-context";
import { apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { GateLayout } from "@/components/mh/layout/gate-layout";
import { JoinStepContent } from "@/components/mh/members/join-step-content";
import { useConfirmAction } from "@/components/mh/feedback/confirmation-context";

export const Route = createFileRoute("/join")({
  head: () =>
    pageHead("Join with an invitation", "MASRI HEAT is invitation-only. Enter your code to join."),
  validateSearch: (search: Record<string, unknown>) => ({
    code: typeof search["code"] === "string" ? search["code"] : "",
  }),
  component: Join,
});

function Join() {
  const { t, verifyInvitation, register } = useStore((store) => ({
    t: store.t,
    verifyInvitation: store.verifyInvitation,
    register: store.register,
  }));
  const search = Route.useSearch();
  const confirm = useConfirmAction();
  const navigate = useNavigate();
  const [step, setStep] = useState<"code" | "form" | "done">("code");
  const [code, setCode] = useState(search.code);
  const [invitedEmail, setInvitedEmail] = useState("");
  const [failure, setFailure] = useState<PageError | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    country: "",
    password: "",
    passwordConfirm: "",
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (search.code) setCode(search.code.toUpperCase());
  }, [search.code]);

  const verify = async () => {
    setBusy(true);
    try {
      const result = await verifyInvitation(code.trim().toUpperCase());
      if (result.valid) {
        setInvitedEmail(result.recipientEmail ?? "");
        if (result.recipientEmail) {
          setForm((current) => ({ ...current, email: result.recipientEmail! }));
        }
        setError("");
        setStep("form");
      } else setError(t("join.invalid"));
    } catch (reason) {
      setFailure(serviceFailure(reason));
      setError(apiErrorText(t, reason));
    } finally {
      setBusy(false);
    }
  };
  const create = async () => {
    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.country.trim() ||
      form.password.length < 10 ||
      form.password !== form.passwordConfirm
    ) {
      setError(
        form.password !== form.passwordConfirm ? t("join.passwordMismatch") : t("join.required"),
      );
      return;
    }
    if (!(await confirm())) return;
    setBusy(true);
    try {
      await register({
        code: code.trim().toUpperCase(),
        name: form.name,
        email: form.email,
        country: form.country,
        password: form.password,
      });
      setError("");
      setStep("done");
    } catch (reason) {
      setFailure(serviceFailure(reason));
      setError(apiErrorText(t, reason));
    } finally {
      setBusy(false);
    }
  };

  if (failure) return <ErrorScreen code={failure} />;
  return (
    <GateLayout>
      <JoinStepContent
        step={step}
        error={error}
        code={code}
        setCode={setCode}
        form={form}
        setForm={setForm}
        invitedEmail={invitedEmail}
        busy={busy}
        onVerify={() => void verify()}
        onCreate={() => void create()}
        onEnter={() => navigate({ to: "/" })}
      />
    </GateLayout>
  );
}
