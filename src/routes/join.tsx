import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store-context";
import { pageHead } from "@/lib/format";
import { INVITATION_CODES } from "@/data/mock";
import { IMG } from "@/data/images";
import { GateLayout } from "@/components/mh/GateLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/join")({
  head: () =>
    pageHead("Join with an invitation", "MASRI HEAT is invitation-only. Enter your code to join."),
  component: Join,
});

function Join() {
  const { t, update } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState<"code" | "form" | "done">("code");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", country: "" });

  const verify = () => {
    if (INVITATION_CODES.includes(code.trim().toUpperCase())) {
      setError("");
      setStep("form");
    } else setError(t("join.invalid"));
  };
  const create = () => {
    if (!form.name.trim() || !form.email.trim() || !form.country.trim()) {
      setError(t("join.required"));
      return;
    }
    const id = newId("u");
    const username =
      form.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ".")
        .replace(/^\.|\.$/g, "") || id;
    update((s) => ({
      ...s,
      accountId: id,
      extraMembers: [
        ...s.extraMembers,
        {
          id,
          displayName: form.name.trim(),
          username,
          bio: "",
          country: form.country.trim(),
          joinedAt: new Date().toISOString().slice(0, 10),
          role: "member",
          badges: [],
          cover: IMG.pyramidCity,
          hue: Math.floor(Math.random() * 360),
          postsCount: 0,
        },
      ],
    }));
    setError("");
    setStep("done");
  };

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
              verify();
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
            <Button type="submit" className="w-full bg-gold">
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
                maxLength={120}
                value={form.email}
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
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full bg-gold">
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
