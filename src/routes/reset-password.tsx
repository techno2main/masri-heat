import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { api, apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { GateLayout } from "@/components/mh/layout/gate-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Set your password", "Activate your MASRI HEAT member account."),
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search["token"] === "string" ? search["token"] : "",
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const t = useStore((store) => store.t);
  const { token } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError(t("reset.mismatch"));
      return;
    }
    if (!token) {
      setError(t("reset.invalid"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.post<void>("/auth/password/reset", { token, password });
      setComplete(true);
    } catch (reason) {
      setError(apiErrorText(t, reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <GateLayout>
      {complete ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto size-10 text-primary" />
          <h1 className="mt-4 text-3xl font-bold text-gold">{t("reset.success")}</h1>
          <p className="mt-2 text-muted-foreground">{t("reset.successText")}</p>
          <Button asChild className="mt-6 bg-gold">
            <Link to="/login">{t("reset.goLogin")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-bold">{t("reset.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("reset.description")}</p>
          <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
            <div className="space-y-2">
              <Label htmlFor="setup-password">{t("join.password")}</Label>
              <Input
                id="setup-password"
                type="password"
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="setup-password-confirm">{t("reset.confirm")}</Label>
              <Input
                id="setup-password-confirm"
                type="password"
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={saving} className="w-full bg-gold">
              {saving ? t("common.loading") : t("reset.submit")}
            </Button>
          </form>
        </>
      )}
    </GateLayout>
  );
}
