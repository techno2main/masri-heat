import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Crown, KeyRound, Shield, Star, User } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { DEMO_ACCOUNTS } from "@/data/mock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GateLayout } from "@/components/mh/GateLayout";

export const Route = createFileRoute("/login")({
  head: () =>
    pageHead("Sign in", "Sign in to MASRI HEAT, the private community around Ellene Masri."),
  component: Login,
});

const ICON = { member: User, premium: Crown, admin: Shield, ellene: Star };

function Login() {
  const { t, update } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const enter = (id: string) => {
    update((s) => ({ ...s, accountId: id }));
    navigate({ to: "/" });
  };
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
          if (email && password) enter(DEMO_ACCOUNTS.member);
        }}
      >
        <div>
          <Label htmlFor="email">{t("login.email")}</Label>
          <Input
            id="email"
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
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full bg-gold">
          {t("login.submit")}
        </Button>
      </form>
      <div className="mt-8 rounded-xl border border-primary/30 bg-card p-4">
        <div className="text-sm font-semibold text-primary">{t("login.demo")}</div>
        <p className="mt-1 text-xs text-muted-foreground">{t("login.demoHint")}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(Object.entries(DEMO_ACCOUNTS) as [keyof typeof DEMO_ACCOUNTS, string][]).map(
            ([role, id]) => {
              const Icon = ICON[role];
              return (
                <Button key={role} variant="outline" size="sm" onClick={() => enter(id)}>
                  <Icon /> {t(`role.${role}`)}
                </Button>
              );
            },
          )}
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("login.noAccount")}{" "}
        <Link to="/join" className="font-semibold text-primary">
          <KeyRound className="mr-1 inline size-3.5" />
          {t("login.join")}
        </Link>
      </p>
    </GateLayout>
  );
}
