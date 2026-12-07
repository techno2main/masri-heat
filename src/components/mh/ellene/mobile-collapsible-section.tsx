import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { SectionTitle } from "@/components/mh/layout/ui";

export function MobileCollapsibleSection({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const contentId = useId();
  const [isMobile, setIsMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => {
      setIsMobile(query.matches);
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const target = hash ? document.getElementById(hash) : null;
      if (query.matches && window.location.hash) setMobileOpen(true);
    };
    update();
    query.addEventListener("change", update);
    window.addEventListener("hashchange", update);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("hashchange", update);
    };
  }, [contentId]);

  useEffect(() => {
    if (!isMobile || !mobileOpen) return;
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (!hash) return;
    const target = document.getElementById(hash);
    if (target && document.getElementById(contentId)?.contains(target)) {
      requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, [contentId, isMobile, mobileOpen]);

  return (
    <section className={className}>
      {isMobile ? (
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls={contentId}
          onClick={() => setMobileOpen((open) => !open)}
          className="mb-4 flex w-full items-center justify-between gap-3 text-left"
        >
          <span
            role="heading"
            aria-level={2}
            className="flex min-w-0 items-center gap-3 font-display text-lg font-semibold text-primary"
          >
            <span className="h-px w-6 shrink-0 bg-primary/60" />
            <span className="truncate">{title}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`size-4 shrink-0 transition-transform ${mobileOpen ? "rotate-180" : ""}`}
          />
        </button>
      ) : (
        <SectionTitle>{title}</SectionTitle>
      )}
      {(!isMobile || mobileOpen) && <div id={contentId}>{children}</div>}
    </section>
  );
}
