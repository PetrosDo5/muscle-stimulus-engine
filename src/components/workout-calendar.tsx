import { Pressable, StyleSheet, View } from "react-native";
import { colors } from "@/constants/colors";
import {
  addCalendarMonths,
  calendarMonthDays,
  localDateKey,
  sameCalendarDay,
  startOfMonth,
} from "@/lib/date-time";
import { Card } from "./card";
import { AppText } from "./typography";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type WorkoutCalendarProps = {
  selectedDate: Date;
  visibleMonth: Date;
  onSelectDate: (date: Date) => void;
  onVisibleMonthChange: (month: Date) => void;
  workoutCounts?: Record<string, number>;
};

export function WorkoutCalendar({
  selectedDate,
  visibleMonth,
  onSelectDate,
  onVisibleMonthChange,
  workoutCounts = {},
}: WorkoutCalendarProps) {
  const today = new Date();
  const days = calendarMonthDays(visibleMonth);
  const weeks = Array.from({ length: 6 }, (_, index) =>
    days.slice(index * 7, index * 7 + 7),
  );

  const selectDay = (day: Date) => {
    if (
      day.getMonth() !== visibleMonth.getMonth() ||
      day.getFullYear() !== visibleMonth.getFullYear()
    ) {
      onVisibleMonthChange(startOfMonth(day));
    }
    onSelectDate(day);
  };

  const selectToday = () => {
    const now = new Date();
    onVisibleMonthChange(startOfMonth(now));
    onSelectDate(now);
  };

  return (
    <Card style={styles.calendarCard}>
      <View style={styles.monthHeading}>
        <Pressable
          accessibilityLabel="Previous month"
          hitSlop={10}
          onPress={() =>
            onVisibleMonthChange(addCalendarMonths(visibleMonth, -1))
          }
          style={styles.monthButton}
        >
          <AppText variant="heading">‹</AppText>
        </Pressable>
        <View style={styles.monthCopy}>
          <AppText variant="heading">
            {visibleMonth.toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </AppText>
          <Pressable hitSlop={8} onPress={selectToday}>
            <AppText variant="caption" color={colors.accent}>
              Jump to today
            </AppText>
          </Pressable>
        </View>
        <Pressable
          accessibilityLabel="Next month"
          hitSlop={10}
          onPress={() =>
            onVisibleMonthChange(addCalendarMonths(visibleMonth, 1))
          }
          style={styles.monthButton}
        >
          <AppText variant="heading">›</AppText>
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((weekday) => (
          <View key={weekday} style={styles.weekdayCell}>
            <AppText variant="caption" style={styles.weekdayText}>
              {weekday.toUpperCase()}
            </AppText>
          </View>
        ))}
      </View>

      <View style={styles.weeks}>
        {weeks.map((week) => (
          <View key={localDateKey(week[0]!)} style={styles.weekRow}>
            {week.map((day) => {
              const key = localDateKey(day);
              const count = workoutCounts[key] ?? 0;
              const selected = sameCalendarDay(day, selectedDate);
              const isToday = sameCalendarDay(day, today);
              const outsideMonth =
                day.getMonth() !== visibleMonth.getMonth() ||
                day.getFullYear() !== visibleMonth.getFullYear();

              return (
                <Pressable
                  accessibilityLabel={`${day.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}${count > 0 ? `, ${count} workout${count === 1 ? "" : "s"}` : ""}`}
                  accessibilityRole="button"
                  key={key}
                  onPress={() => selectDay(day)}
                  style={({ pressed }) => [
                    styles.dayCell,
                    outsideMonth ? styles.outsideMonth : null,
                    isToday ? styles.today : null,
                    selected ? styles.selectedDay : null,
                    pressed ? styles.pressedDay : null,
                  ]}
                >
                  <AppText
                    variant="label"
                    color={selected ? colors.accentInk : colors.ink}
                  >
                    {day.getDate()}
                  </AppText>
                  {count > 0 ? (
                    <View
                      style={[
                        styles.workoutBadge,
                        selected ? styles.selectedBadge : null,
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={selected ? colors.accentInk : colors.accent}
                        style={styles.badgeText}
                      >
                        {count}
                      </AppText>
                    </View>
                  ) : (
                    <View style={styles.badgeSpacer} />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  calendarCard: { gap: 14, padding: 14 },
  monthHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 2,
  },
  monthCopy: { alignItems: "center", gap: 2 },
  monthButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  weeks: { gap: 4 },
  weekRow: { flexDirection: "row", gap: 4 },
  weekdayCell: { flex: 1, alignItems: "center", paddingVertical: 2 },
  weekdayText: { fontSize: 10 },
  dayCell: {
    flex: 1,
    minWidth: 0,
    height: 54,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: colors.surfaceRaised,
  },
  outsideMonth: { opacity: 0.34 },
  today: { borderColor: colors.accent },
  selectedDay: { backgroundColor: colors.accent, borderColor: colors.accent },
  pressedDay: { opacity: 0.72 },
  workoutBadge: {
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#173323",
  },
  selectedBadge: { backgroundColor: "#57C67D" },
  badgeText: { fontSize: 9, lineHeight: 12 },
  badgeSpacer: { height: 16 },
});
