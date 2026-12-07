import type { Dispatch, SetStateAction } from "react";
import type { StoreContextValue } from "@/lib/store-context";
import { SectionTitle } from "@/components/mh/layout/ui";
import { Calendar } from "@/components/ui/calendar";

export function EventCalendarPanel({
  eventDays,
  month,
  setMonth,
  day,
  setDay,
  t,
}: {
  eventDays: Date[];
  month: Date;
  setMonth: (month: Date) => void;
  day: Date | undefined;
  setDay: Dispatch<SetStateAction<Date | undefined>>;
  t: StoreContextValue["t"];
}) {
  return (
    <aside>
      <SectionTitle>{t("events.calendar")}</SectionTitle>
      <div className="rounded-xl border border-border bg-card p-2">
        <Calendar
          mode="single"
          month={month}
          onMonthChange={setMonth}
          selected={day}
          onSelect={(selectedDay) => {
            setDay(selectedDay);
            if (selectedDay)
              setMonth(new Date(selectedDay.getFullYear(), selectedDay.getMonth(), 1));
          }}
          modifiers={{ event: eventDays }}
          modifiersClassNames={{
            event: "font-bold text-primary underline decoration-primary underline-offset-4",
          }}
        />
      </div>
    </aside>
  );
}
