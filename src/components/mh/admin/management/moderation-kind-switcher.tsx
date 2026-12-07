import type { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";

export function ModerationKindSwitcher({
  kind,
  t,
  onChange,
}: {
  kind: "posts" | "comments";
  t: (key: TranslationKey) => string;
  onChange: (kind: "posts" | "comments") => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant={kind === "posts" ? "default" : "outline"} onClick={() => onChange("posts")}>
        {t("admin.moderationPosts")}
      </Button>
      <Button
        variant={kind === "comments" ? "default" : "outline"}
        onClick={() => onChange("comments")}
      >
        {t("admin.moderationComments")}
      </Button>
    </div>
  );
}
