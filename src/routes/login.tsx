import { serviceFailure } from "@/lib/service-failure";
import { ErrorScreen } from "@/components/mh/feedback/error-screen";
import type { PageError } from "@/lib/error-page";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { apiErrorText } from "@/lib/api/client";
import { pageHead } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GateLayout } from "@/components/mh/layout/gate-layout";

export const Route = createFileRoute("/login")({
  head: () =>
    pageHead("Sign in", "Sign in to MASRI HEAT, the private community around Ellene Masri."),
  component: Login,
});

function Login() {
  const { t, login, me } = useStore((store) => ({ t: store.t, login: store.login, me: store.me }));
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState<PageError | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [redirectAfterLogin, setRedirectAfterLogin] = useState(false);
  useEffect(() => {
    if (redirectAfterLogin && me) void navigate({ to: "/" });
  }, [redirectAfterLogin, me, navigate]);
  if (failure) return <ErrorScreen code={failure} />;
  return (
    <GateLayout>
      <div className="mb-2 font-display text-2xl font-bold tracking-[0.15em] text-gold lg:hidden">
        MASRI HEAT
      </div>
      <h1 className="text-3xl font-bold">{t("login.title")}</h1>
      <p className="mt-2 text-muted-foreground">{t("login.subtitle")}</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!email || !password || busy) return;
          setBusy(true);
          setError("");
          void login(email, password)
            .then(() => setRedirectAfterLogin(true))
            .catch((reason: unknown) => {
              setFailure(serviceFailure(reason));
              setError(apiErrorText(t, reason));
            })
            .finally(() => setBusy(false));
        }}
      >
        <div>
          <Label htmlFor="email">{t("login.email")}</Label>
          <Input
            id="email"
            autoComplete="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="pw">{t("login.password")}</Label>
          <Input
            id="pw"
            autoComplete="current-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full bg-gold">
          {t("login.submit")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("login.noAccount")}{" "}
        <Link to="/join" search={{ code: "" }} className="font-semibold text-primary">
          <KeyRound className="mr-1 inline size-3.5" />
          {t("login.join")}
        </Link>
      </p>
    </GateLayout>
  );
}
