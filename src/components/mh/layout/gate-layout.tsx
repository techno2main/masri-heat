import type { ReactNode } from "react";
import { IMG } from "@/data/images";
import { LangToggle } from "@/components/mh/localization/language-toggle";

export function GateLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden lg:block">
        <img
          src={IMG.templeHero}
          alt=""
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-veil" />
        <div className="absolute bottom-10 left-10 right-10">
          <div className="font-display text-5xl font-bold tracking-[0.15em] text-gold">
            MASRI HEAT
          </div>
          <p className="mt-2 text-lg text-foreground/80">One community. One universe.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="absolute right-4 top-4">
          <LangToggle />
        </div>
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
