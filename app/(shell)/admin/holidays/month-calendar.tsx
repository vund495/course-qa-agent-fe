import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ADMIN_CARD } from "@/components/shared/AdminPageShell";
import { Button } from "@/components/ui/button";
import { formatIsoDateForDisplay } from "@/components/ui/date-input";
import { buildMonthGrid, formatMonthKey, formatMonthTitle, isDateInMonth } from "@/features/attendance/calendar-month";
import { formatLocalDate } from "@/features/attendance/attendance-week-picker";
import type { LeaveStatus } from "@/lib/handover-api";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEAVE_BADGES = {
  accepted: { label: "Approved", style: "bg-emerald-100 text-emerald-900" },
  pending: { label: "Pending", style: "bg-amber-100 text-amber-900" },
  rejected: { label: "Rejected", style: "bg-rose-100 text-rose-900" },
} satisfies Record<LeaveStatus, { label: string; style: string }>;
const HOLIDAY_BADGE = { label: "Holiday", style: "bg-sky-100 text-sky-950" };
const CELL_ENTRY_LIMIT = 2;

export type CalendarEntry = {
  key: string;
  title: string;
  scope: string;
  from: string;
  to: string;
  status?: LeaveStatus;
};

export function MonthCalendar({
  month,
  currentYear,
  selectedDay,
  entries,
  loading,
  onMonthChange,
  onSelectDay,
}: {
  month: string;
  currentYear: number;
  selectedDay: string;
  entries: CalendarEntry[];
  loading: boolean;
  onMonthChange: (month: string) => void;
  onSelectDay: (day: string) => void;
}) {
  const [year, monthNumber] = month.split("-").map(Number);
  const dates = buildMonthGrid(month);
  const detailsId = useId();
  const selectedEntries = entries.filter(({ from, to }) => from <= selectedDay && to >= selectedDay);

  function moveMonth(offset: number) {
    onMonthChange(formatMonthKey(formatLocalDate(new Date(year, monthNumber - 1 + offset, 1))));
  }

  return (
    <section aria-label="Holiday and leave calendar" className={cn(ADMIN_CARD, "overflow-hidden")}>
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-5">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous month"
          disabled={year === currentYear - 1 && monthNumber === 1}
          onClick={() => moveMonth(-1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <h2 aria-live="polite" className="text-base font-semibold">{formatMonthTitle(month)}</h2>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next month"
          disabled={year === currentYear + 1 && monthNumber === 12}
          onClick={() => moveMonth(1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <div className="grid grid-cols-7 border-y border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-700">
        {WEEKDAYS.map((weekday) => <span key={weekday} className="py-2">{weekday}</span>)}
      </div>
      <div
        key={month}
        className="grid grid-cols-7 gap-px bg-slate-200 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      >
        {dates.map((date) => {
          if (!isDateInMonth(date, month)) {
            return <div key={date} aria-hidden="true" className="bg-slate-50" />;
          }
          const dayEntries = entries.filter(({ from, to }) => from <= date && to >= date);
          const overflow = dayEntries.length - CELL_ENTRY_LIMIT;
          const selected = date === selectedDay;
          const countId = `${detailsId}-${date}`;
          return (
            <button
              key={date}
              type="button"
              aria-label={formatIsoDateForDisplay(date, "-")}
              aria-controls={detailsId}
              aria-describedby={countId}
              aria-pressed={selected}
              className={cn(
                "flex min-h-20 min-w-0 flex-col gap-1 px-1 py-1.5 text-left text-xs hover:bg-blue-50 motion-safe:transition-[background-color,box-shadow] motion-safe:duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700 sm:min-h-24 sm:px-2",
                selected ? "bg-blue-50 ring-2 ring-inset ring-blue-600" : "bg-white",
              )}
              onClick={() => onSelectDay(date)}
            >
              <span id={countId} className="sr-only">{dayEntries.length} entries</span>
              <span className="px-1 font-medium tabular-nums">{Number(date.slice(-2))}</span>
              {dayEntries.slice(0, CELL_ENTRY_LIMIT).map((entry) => {
                const badge = entry.status ? LEAVE_BADGES[entry.status] : HOLIDAY_BADGE;
                return (
                  <span key={entry.key} className={cn("w-full truncate rounded px-1 py-0.5 text-[11px]", badge.style)}>
                    {badge.label} · {entry.title}
                  </span>
                );
              })}
              {overflow > 0 && <span className="px-1 font-medium text-slate-700">+{overflow} more</span>}
            </button>
          );
        })}
      </div>
      <section id={detailsId} aria-label="Selected day" className="border-t border-slate-200 px-3 py-4 sm:px-5">
        <h3 className="text-sm font-semibold">
          <time dateTime={selectedDay}>{formatIsoDateForDisplay(selectedDay, "-")}</time>
        </h3>
        {selectedEntries.length > 0 ? (
          <ul
            key={selectedDay}
            className="mt-2 divide-y divide-slate-100 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150"
          >
            {selectedEntries.map((entry) => {
              const badge = entry.status ? LEAVE_BADGES[entry.status] : HOLIDAY_BADGE;
              return (
                <li key={entry.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  {entry.status && <span className="text-slate-600">Teacher leave</span>}
                  <span className="font-medium">{entry.title}</span>
                  <span className="text-slate-600">{entry.scope}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", badge.style)}>
                    {badge.label}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-600">{loading ? "Loading entries…" : "No entries for this day."}</p>
        )}
      </section>
    </section>
  );
}
