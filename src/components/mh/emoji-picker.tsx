import { useRef, useState, type RefObject } from "react";
import { Smile } from "lucide-react";
import { useStore } from "@/lib/store-context";
import type { TranslationKey } from "@/i18n/en";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const emojiGroups: { title: TranslationKey; items: string[] }[] = [
  {
    title: "wall.emoji.faces",
    items: ["🥹", "😍", "🥰", "😘", "🤩", "😎", "😂", "🤣", "😊", "😉", "😏", "🤗", "😻", "🙃"],
  },
  {
    title: "wall.emoji.hearts",
    items: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🩷", "🩵", "💖", "💘", "💝", "❤️‍🔥"],
  },
  {
    title: "wall.emoji.gestures",
    items: ["👏", "🙌", "🫶", "🤝", "🤞", "🤟", "👌", "👍", "💪", "🙏", "👋", "🫡", "💅", "🫰"],
  },
  {
    title: "wall.emoji.celebration",
    items: ["🔥", "✨", "🎉", "🥳", "🎊", "💫", "🌟", "⚡", "💥", "🎆", "🏆", "👑", "💎", "🪩"],
  },
  {
    title: "wall.emoji.musicArt",
    items: ["🎤", "🎶", "🎵", "🎧", "🎹", "🎸", "🎷", "🥁", "🎨", "🖌️", "📸", "🎬", "🪄", "💃"],
  },
  {
    title: "wall.emoji.egypt",
    items: ["🐈", "🐪", "🦂", "🌙", "☀️", "🌹", "🪷", "🏺", "🔱", "🦅", "🪬", "🐍", "☥", "✨"],
  },
];

export function EmojiPicker({
  field,
  value,
  onChange,
}: {
  field: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  value: string;
  onChange: (text: string) => void;
}) {
  const t = useStore((store) => store.t);
  const [open, setOpen] = useState(false);
  const caret = useRef<number | null>(null);
  function insert(emoji: string) {
    const input = field.current;
    if (!input) return;
    const start = input.selectionStart ?? value.length;
    const end = input.selectionEnd ?? start;
    onChange(value.slice(0, start) + emoji + value.slice(end));
    caret.current = start + emoji.length;
    setOpen(false);
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={t("wall.chooseEmoji")}>
          <Smile />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={t("wall.chooseEmoji")}
        className="max-h-80 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-3"
        onCloseAutoFocus={(event) => {
          if (caret.current === null) return;
          event.preventDefault();
          field.current?.focus();
          field.current?.setSelectionRange(caret.current, caret.current);
          caret.current = null;
        }}
      >
        {emojiGroups.map((group) => (
          <section key={group.title} className="mb-3 last:mb-0">
            <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{t(group.title)}</h3>
            <div className="grid grid-cols-7 gap-1">
              {group.items.map((emoji) => (
                <Button
                  key={emoji}
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-xl"
                  aria-label={emoji}
                  onClick={() => insert(emoji)}
                >
                  {emoji}
                </Button>
              ))}
            </div>
          </section>
        ))}
      </PopoverContent>
    </Popover>
  );
}
