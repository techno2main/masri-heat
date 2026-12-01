import { useRef, useState, type RefObject } from "react";
import { Smile } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const emojis = [
  "😊",
  "😂",
  "🥰",
  "🤩",
  "🥳",
  "😎",
  "😍",
  "👏",
  "🙌",
  "🙏",
  "💪",
  "👍",
  "❤️",
  "🔥",
  "✨",
  "🎉",
  "🎶",
  "🎤",
  "🎨",
  "🌟",
  "👑",
  "🌹",
  "🐈",
  "💛",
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
  const { t } = useStore();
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
        className="grid w-fit max-w-full grid-cols-6 gap-1 p-2"
        onCloseAutoFocus={(event) => {
          if (caret.current === null) return;
          event.preventDefault();
          field.current?.focus();
          field.current?.setSelectionRange(caret.current, caret.current);
          caret.current = null;
        }}
      >
        {emojis.map((emoji) => (
          <Button
            key={emoji}
            type="button"
            size="icon"
            variant="ghost"
            onClick={() => insert(emoji)}
          >
            {emoji}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
