import {
  addCalendarMonths,
  calendarMonthDays,
  formatClockPart,
  localDateKey,
  parseClockPart,
  sameCalendarDay,
  withLocalDate,
  withLocalTime,
} from "./date-time";

describe("workout date and calendar helpers", () => {
  test("builds a six-week Monday-first calendar grid", () => {
    const days = calendarMonthDays(new Date(2026, 7, 1));

    expect(days).toHaveLength(42);
    expect(days[0]?.getDay()).toBe(1);
    expect(days.some((day) => localDateKey(day) === "2026-08-01")).toBe(true);
    expect(addCalendarMonths(new Date(2026, 7, 1), -1).getMonth()).toBe(6);
  });

  test("changes the day without losing the selected local time", () => {
    const original = new Date(2026, 7, 6, 18, 45);
    const moved = withLocalDate(original, new Date(2026, 6, 24));

    expect(localDateKey(moved)).toBe("2026-07-24");
    expect(moved.getHours()).toBe(18);
    expect(moved.getMinutes()).toBe(45);
    expect(sameCalendarDay(moved, new Date(2026, 6, 24, 1, 0))).toBe(true);
  });

  test("validates and applies a user-entered time", () => {
    expect(parseClockPart("23", 23)).toBe(23);
    expect(parseClockPart("24", 23)).toBeNull();
    expect(parseClockPart("60", 59)).toBeNull();
    expect(formatClockPart(7)).toBe("07");

    const dateTime = withLocalTime(new Date(2026, 6, 24), 9, 5);
    expect(dateTime.getHours()).toBe(9);
    expect(dateTime.getMinutes()).toBe(5);
  });
});
