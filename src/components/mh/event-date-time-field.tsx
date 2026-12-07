import { CalendarDays } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { languages } from "@/i18n/languages";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function EventDateTimeField({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
}) {
  const { lang, t } = useStore((store) => ({ lang: store.state.lang, t: store.t }));
  const selected = value ? new Date(value) : undefined;
  const time = value.slice(11, 16) || "19:00";
  function updateDate(date?: Date) {
    if (!date) return;
    onChange(`${localDate(date)}T${time}`);
  }
  function updateTime(nextTime: string) {
    if (!nextTime) return;
    const datePart = selected ? localDate(selected) : localDate(new Date());
    onChange(`${datePart}T${nextTime}`);
  }
  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
      <div className="grid gap-2">
        <span className="text-sm font-medium">{label}</span>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="justify-start font-normal"
              disabled={disabled}
            >
              <CalendarDays />
              {selected
                ? new Intl.DateTimeFormat(languages[lang]?.locale ?? lang, {
                    dateStyle: "medium",
                  }).format(selected)
                : t("events.chooseDate")}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-0">
            <Calendar mode="single" selected={selected} onSelect={updateDate} initialFocus />
          </PopoverContent>
        </Popover>
      </div>
      <div className="grid gap-2">
        <label htmlFor="event-time" className="text-sm font-medium">
          {t("events.time")}
        </label>
        <Input
          id="event-time"
          type="time"
          value={time}
          onChange={(event) => updateTime(event.target.value)}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
