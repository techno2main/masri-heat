import { Check, ChevronDown } from "lucide-react";
import { useId } from "react";
import { getLanguage, getLanguageCodes } from "@/i18n/languages";
import { useStore } from "@/lib/store-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function LanguageFlag({ code }: { code: string }) {
  const country = code.toLowerCase() === "en" ? "us" : code.toLowerCase().split("-").at(-1);
  const clipId = useId();
  const flagClass = "size-6 shrink-0";

  if (country === "us") {
    return (
      <svg viewBox="0 0 24 24" className={flagClass} aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="11" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path fill="#fff" d="M0 0h24v24H0z" />
          {[0, 4, 8, 12, 16, 20].map((y) => (
            <path key={y} fill="#b22234" d={`M0 ${y}h24v2H0z`} />
          ))}
          <path fill="#3c3b6e" d="M0 0h11v13H0z" />
          {[2, 5, 8].flatMap((y) =>
            [2, 5, 8].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.65" fill="#fff" />),
          )}
        </g>
        <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeOpacity=".18" />
      </svg>
    );
  }
  if (country === "fr") {
    return (
      <svg viewBox="0 0 24 24" className={flagClass} aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="11" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path fill="#1b3f8b" d="M0 0h8v24H0z" />
          <path fill="#fff" d="M8 0h8v24H8z" />
          <path fill="#ed2939" d="M16 0h8v24h-8z" />
        </g>
        <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeOpacity=".18" />
      </svg>
    );
  }
  if (country === "es") {
    return (
      <svg viewBox="0 0 24 24" className={flagClass} aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="11" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path fill="#aa151b" d="M0 0h24v24H0z" />
          <path fill="#f1bf00" d="M0 6h24v12H0z" />
          <path fill="#aa151b" d="M0 0h24v5H0zm0 19h24v5H0z" />
        </g>
        <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeOpacity=".18" />
      </svg>
    );
  }
  if (country === "gb") {
    return (
      <svg viewBox="0 0 24 24" className={flagClass} aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="11" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path fill="#21468b" d="M0 0h24v24H0z" />
          <path stroke="#fff" strokeWidth="5" d="m0 0 24 24M24 0 0 24" />
          <path stroke="#c8102e" strokeWidth="2" d="m0 0 24 24M24 0 0 24" />
          <path stroke="#fff" strokeWidth="8" d="M12 0v24M0 12h24" />
          <path stroke="#c8102e" strokeWidth="4" d="M12 0v24M0 12h24" />
        </g>
        <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeOpacity=".18" />
      </svg>
    );
  }
  return (
    <span
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm leading-none"
      aria-hidden="true"
    >
      {getLanguage(code).flag}
    </span>
  );
}

export function LangToggle() {
  const { lang, update } = useStore((store) => ({ lang: store.state.lang, update: store.update }));
  const languageCodes = getLanguageCodes();
  const activeLanguage = getLanguage(lang);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:border-primary/60 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
        aria-label={`${activeLanguage.name} — language`}
      >
        <LanguageFlag code={lang} />
        <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {languageCodes.map((code) => {
          const language = getLanguage(code);
          const selected = lang === code;
          return (
            <DropdownMenuItem
              key={code}
              lang={code}
              onSelect={() => update((current) => ({ ...current, lang: code }))}
              aria-current={selected ? "true" : undefined}
              className={
                selected
                  ? "bg-primary text-primary-foreground focus:bg-primary focus:text-primary-foreground"
                  : ""
              }
            >
              <LanguageFlag code={code} />
              <span className="flex-1">{language.name}</span>
              {selected && <Check className="size-4" aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
