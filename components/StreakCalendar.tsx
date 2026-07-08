import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/lib/theme';

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_LABELS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Local YYYY-MM-DD for a given year/month(0-indexed)/day. */
function isoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export interface StreakCalendarProps {
  /** Year and 0-indexed month currently displayed. */
  year: number;
  month: number;
  /** Dates (YYYY-MM-DD) where the daily goal was met via real practice. */
  goalMetDates: Set<string>;
  /** Dates (YYYY-MM-DD) manually backfilled. */
  backfilledDates: Set<string>;
  /** Today, as YYYY-MM-DD (local). */
  todayISO: string;
  backfillsRemaining: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  /** Only fires for a past, not-yet-counted day when backfills remain. */
  onSelectDay: (dateISO: string) => void;
}

export function StreakCalendar({
  year,
  month,
  goalMetDates,
  backfilledDates,
  todayISO,
  backfillsRemaining,
  onPrevMonth,
  onNextMonth,
  onSelectDay,
}: StreakCalendarProps) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const isCurrentMonth = `${year}-${pad2(month + 1)}` === todayISO.slice(0, 7);

  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <View>
      <View style={styles.header}>
        <Pressable onPress={onPrevMonth} hitSlop={12} style={styles.navBtn}>
          <Text style={styles.navArrow}>‹</Text>
        </Pressable>
        <Text style={styles.monthLabel}>
          {MONTH_LABELS[month]} {year}
        </Text>
        <Pressable
          onPress={onNextMonth}
          hitSlop={12}
          disabled={isCurrentMonth}
          style={styles.navBtn}
        >
          <Text style={[styles.navArrow, isCurrentMonth && styles.navArrowDisabled]}>›</Text>
        </Pressable>
      </View>

      <View style={styles.weekdayRow}>
        {WEEKDAY_LABELS.map((w, i) => (
          <Text key={i} style={styles.weekdayLabel}>
            {w}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((day, i) => {
          if (day === null) return <View key={`blank-${i}`} style={styles.cell} />;

          const dateISO = isoDate(year, month, day);
          const isFuture = dateISO > todayISO;
          const isToday = dateISO === todayISO;
          const goalMet = goalMetDates.has(dateISO);
          const backfilled = backfilledDates.has(dateISO);
          const counted = goalMet || backfilled;
          const canBackfill = !isFuture && !isToday && !counted && backfillsRemaining > 0;

          return (
            <View key={dateISO} style={styles.cell}>
              <Pressable
                disabled={!canBackfill}
                onPress={() => onSelectDay(dateISO)}
                style={[
                  styles.day,
                  counted && styles.dayCounted,
                  backfilled && styles.dayBackfilled,
                  isToday && styles.dayToday,
                  isFuture && styles.dayFuture,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    counted && styles.dayTextCounted,
                    isFuture && styles.dayTextFuture,
                  ]}
                >
                  {day}
                </Text>
                {backfilled ? <View style={styles.backfillDot} /> : null}
              </Pressable>
            </View>
          );
        })}
      </View>

      <Text style={styles.footNote}>
        {backfillsRemaining} of 3 monthly backfills left — tap a missed day to mark it practiced.
      </Text>
    </View>
  );
}

const CELL_SIZE = 36;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { padding: spacing.xs },
  navArrow: { fontSize: 22, color: colors.primary, fontWeight: '700' },
  navArrowDisabled: { color: colors.textFaint },
  monthLabel: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  weekdayRow: { flexDirection: 'row', marginTop: spacing.md },
  weekdayLabel: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: fontSize.xs,
    color: colors.textFaint,
    fontWeight: '700',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.xs },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  day: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCounted: { backgroundColor: colors.successSoft },
  dayBackfilled: { backgroundColor: colors.primarySoft },
  dayToday: { borderWidth: 2, borderColor: colors.primary },
  dayFuture: { opacity: 0.35 },
  dayText: { fontSize: fontSize.sm, color: colors.text, fontWeight: '600' },
  dayTextCounted: { color: colors.success, fontWeight: '800' },
  dayTextFuture: { color: colors.textFaint },
  backfillDot: {
    position: 'absolute',
    bottom: 3,
    width: 5,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  footNote: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: spacing.md },
});
