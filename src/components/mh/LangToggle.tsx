import { getLanguage, getLanguageCodes } from "@/i18n/languages";
import { useStore } from "@/lib/store-context";
import { cn } from "@/lib/utils";

export function LangToggle() {
  const { state, update } = useStore();
  const languageCodes = getLanguageCodes();
  return (
    <div className="flex rounded-full border border-border p-0.5 text-xs font-semibold">
      {languageCodes.map((l) => (
        <button
          key={l}
          lang={l}
          aria-label={getLanguage(l).name}
          onClick={() => update((s) => ({ ...s, lang: l }))}
          aria-pressed={state.lang === l}
          className={cn(
            "rounded-full px-2.5 py-1 uppercase transition-colors",
            state.lang === l
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
