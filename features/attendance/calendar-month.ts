import { formatLocalDate } from "./attendance-week-picker";

export function formatMonthKey(dateIso: string): string {
  return dateIso.slice(0, 7);
}

export function formatMonthTitle(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  return new Date(year, monthNumber - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

/**
 * Build a stable six-week Monday-first grid. Keeping 42 cells means the month
 * grid never jumps in height when the first weekday or month length changes.
 */
export function buildMonthGrid(month: string): string[] {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return [];

  const first = new Date(year, monthNumber - 1, 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, monthNumber - 1, 1 - mondayOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + index);
    return formatLocalDate(day);
  });
}

export function isDateInMonth(dateIso: string, month: string): boolean {
  return dateIso.startsWith(`${month}-`);
}
