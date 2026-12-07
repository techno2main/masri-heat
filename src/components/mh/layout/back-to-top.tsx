import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigationStore } from "@/lib/store/navigation/navigation-store";

export function BackToTop() {
  const t = useNavigationStore((store) => store.t);
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);

  useEffect(() => {
    const updateVisibility = () => {
      const next = window.scrollY > 420;
      if (next === visibleRef.current) return;
      visibleRef.current = next;
      setVisible(next);
    };
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;
  return (
    <button
      type="button"
      aria-label={t("common.backToTop")}
      title={t("common.backToTop")}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed bottom-20 right-4 z-20 inline-flex size-11 items-center justify-center rounded-full border border-primary/30 bg-background/90 text-primary shadow-lg backdrop-blur transition hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:bottom-6"
    >
      <ArrowUp className="size-5" />
    </button>
  );
}
