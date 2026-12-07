import { Link } from "@tanstack/react-router";
import { Check, Crown, Lock } from "lucide-react";
import { type StoreContextValue } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
import { MobileCollapsibleSection } from "@/components/mh/ellene/mobile-collapsible-section";
import { ExclusiveRubricCard } from "@/components/mh/ellene/exclusive-rubric-card";

export function SecretChamberPremiumSection({
  isPremium,
  state,
  t,
  getMember,
}: {
  isPremium: boolean;
  state: Pick<
    StoreContextValue["state"],
    "announcements" | "lang" | "premium" | "sanctuaryCreations"
  >;
  t: StoreContextValue["t"];
  getMember: StoreContextValue["getMember"];
}) {
  const rubrics = [
    { id: "announcements", label: t("ellene.rubric.announcements") },
    { id: "behind_the_scenes", label: t("ellene.rubric.behindTheScenes") },
    { id: "creations", label: t("ellene.rubric.creations") },
  ] as const;
  const premiumSlides = state.premium.map((item) => ({
    id: `premium-${item.id}`,
    title: item.title,
    description: item.description,
    image: item.image,
    mediaUrl: item.mediaUrl,
    mediaType: item.mediaType ?? "image",
    duration: item.duration,
    rubric:
      item.rubric ??
      (item.kind === "announcement"
        ? "announcements"
        : item.kind === "bts"
          ? "behind_the_scenes"
          : item.kind === "creation"
            ? "creations"
            : "creations"),
  }));
  const communitySlides = state.sanctuaryCreations.map((creation) => {
    const creator = getMember(creation.creatorId);
    return {
      id: `creation-${creation.id}`,
      title: creation.title,
      description: `${creation.description} · ${t("creation.postedBy", { name: creator?.displayName ?? creation.creatorName ?? "—" })}`,
      image: creation.image,
      mediaUrl: creation.mediaUrl ?? undefined,
      mediaType: creation.type,
      rubric: "creations" as const,
    };
  });
  const slides = [...premiumSlides, ...(isPremium ? communitySlides : [])];

  return (
    <MobileCollapsibleSection title={t("ellene.premiumTitle")} className="mt-12 space-y-6">
      <p className="-mt-2 text-sm text-muted-foreground">{t("ellene.premiumDescription")}</p>
      {!isPremium && (
        <section className="rounded-xl border border-primary/40 bg-card p-6 text-center shadow-gold">
          <Lock className="mx-auto size-8 text-primary" />
          <h2 className="mt-3 text-2xl font-bold text-gold">{t("sanctuary.unlock")}</h2>
          <p className="mt-1 text-muted-foreground">{t("sanctuary.lockedText")}</p>
          <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-sm">
            {(["sanctuary.b1", "sanctuary.b2", "sanctuary.b3", "sanctuary.b4"] as const).map(
              (key) => (
                <li key={key} className="flex gap-2">
                  <Check className="size-4 shrink-0 text-primary" />
                  {t(key)}
                </li>
              ),
            )}
          </ul>
          <Button asChild className="mt-5 bg-gold">
            <Link to="/membership">
              <Crown /> {t("membership.choose")}
            </Link>
          </Button>
        </section>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {rubrics.map((rubric) => (
          <ExclusiveRubricCard
            key={rubric.id}
            id={rubric.id}
            title={rubric.label}
            items={slides.filter((slide) => slide.rubric === rubric.id)}
            isPremium={isPremium}
            t={t}
          />
        ))}
      </div>
    </MobileCollapsibleSection>
  );
}
