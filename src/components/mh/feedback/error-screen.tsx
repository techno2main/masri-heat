import { preferredLanguage, defaultLanguage, type Language } from "@/i18n/languages";
import { useEffect, useState } from "react";
import { errorCard, errorStyle, type PageError } from "@/lib/error-page";
export function ErrorScreen({ code, language }: { code: PageError; language?: Language }) {
  const [preferred, setPreferred] = useState<Language>(defaultLanguage);
  useEffect(() => {
    setPreferred(preferredLanguage());
  }, []);
  return (
    <>
      <style>{errorStyle}</style>
      <div dangerouslySetInnerHTML={{ __html: errorCard(code, language ?? preferred) }} />
    </>
  );
}
