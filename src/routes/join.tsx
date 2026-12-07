import { serviceFailure } from "@/lib/service-failure";
import { ErrorScreen } from "@/components/mh/error-screen";
import type { PageError } from "@/lib/error-page";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { GateLayout } from "@/components/mh/GateLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirmAction } from "@/components/mh/confirmation-context";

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
      {step === "code" && (
        <>
          <h1 className="text-3xl font-bold">{t("join.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("join.subtitle")}</p>
          <form
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
          >
            <Label htmlFor="code">{t("join.code")}</Label>
            <Input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="XXXX-XXXX"
              className="font-mono uppercase tracking-widest"
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} className="w-full bg-gold">
              {t("join.verify")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("join.hint")}</p>
          </form>
        </>
      )}
      {step === "form" && (
        <>
          <p className="flex items-center gap-2 text-sm text-accent">
            <CheckCircle2 className="size-4" />
            {t("join.valid")}
          </p>
          <form
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <div>
              <Label htmlFor="name">{t("join.name")}</Label>
              <Input
                id="name"
                maxLength={50}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="jemail">{t("join.email")}</Label>
              <Input
                id="jemail"
                type="email"
                maxLength={190}
                value={form.email}
                disabled={Boolean(invitedEmail)}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="country">{t("join.country")}</Label>
              <Input
                id="country"
                maxLength={60}
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="join-password">{t("join.password")}</Label>
              <Input
                id="join-password"
                type="password"
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="join-password-confirm">{t("join.passwordConfirm")}</Label>
              <Input
                id="join-password-confirm"
                type="password"
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                value={form.passwordConfirm}
                onChange={(e) => setForm({ ...form, passwordConfirm: e.target.value })}
                required
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} className="w-full bg-gold">
              {t("join.create")}
            </Button>
          </form>
        </>
      )}
      {step === "done" && (
        <div className="text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h1 className="mt-4 text-3xl font-bold text-gold">{t("join.success")}</h1>
          <p className="mt-2 text-muted-foreground">{t("join.successText")}</p>
          <Button className="mt-6 bg-gold" onClick={() => navigate({ to: "/" })}>
            {t("join.enter")}
          </Button>
        </div>
      )}
      {step !== "done" && (
        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="text-primary">
            {t("login.submit")}
          </Link>
        </p>
      )}
    </GateLayout>
  );
}
