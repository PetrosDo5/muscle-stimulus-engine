const DAYS_IN_CALENDAR_GRID = 42;

function pad(value: number): string {
  return `${value}`.padStart(2, "0");
}

export function localDateKey(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

export function addCalendarMonths(value: Date, amount: number): Date {
  return new Date(value.getFullYear(), value.getMonth() + amount, 1);
}

export function calendarMonthDays(value: Date): Date[] {
  const first = startOfMonth(value);
  const daysSinceMonday = first.getDay() === 0 ? 6 : first.getDay() - 1;
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - daysSinceMonday);

  return Array.from({ length: DAYS_IN_CALENDAR_GRID }, (_, index) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + index);
    return day;
  });
}

export function sameCalendarDay(left: Date, right: Date): boolean {
  return localDateKey(left) === localDateKey(right);
}

export function withLocalDate(timestamp: Date, selectedDay: Date): Date {
  return new Date(
    selectedDay.getFullYear(),
    selectedDay.getMonth(),
    selectedDay.getDate(),
    timestamp.getHours(),
    timestamp.getMinutes(),
    0,
    0,
  );
}

export function withLocalTime(
  selectedDay: Date,
  hour: number,
  minute: number,
): Date {
  return new Date(
    selectedDay.getFullYear(),
    selectedDay.getMonth(),
    selectedDay.getDate(),
    hour,
    minute,
    0,
    0,
  );
}

export function parseClockPart(value: string, maximum: number): number | null {
  if (!/^\d{1,2}$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= 0 && parsed <= maximum ? parsed : null;
}

export function formatClockPart(value: number): string {
  return pad(value);
}
