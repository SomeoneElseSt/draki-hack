import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DAYS_PER_WEEK, addMonths, dayKey, daysInMonth, isFutureDay, monthName, startOfMonth } from '../../lib/dates';
import { colors } from '../../theme';

const MONTHS_OF_HISTORY = 24;
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const SIDE_PADDING = 8;

// Percent widths resolve against the list's content box, which collapses in an inverted FlatList; use pixels.
function useCellWidth() {
  const { width } = useWindowDimensions();
  return (width - SIDE_PADDING * 2) / DAYS_PER_WEEK;
}

type Props = {
  selected: Date;
  onSelect: (date: Date) => void;
  daysWithSymptoms: Set<string>;
};

// Leading nulls pad the first row so day 1 lands under its weekday.
function monthCells(month: Date): (Date | null)[] {
  const blanks: null[] = Array(month.getDay()).fill(null);
  const days = Array.from({ length: daysInMonth(month) }, (_, index) =>
    new Date(month.getFullYear(), month.getMonth(), index + 1),
  );
  return [...blanks, ...days];
}

function MonthGrid({ month, selectedKey, onSelect, daysWithSymptoms, cellWidth }: {
  cellWidth: number;
  month: Date;
  selectedKey: string;
  onSelect: (date: Date) => void;
  daysWithSymptoms: Set<string>;
}) {
  const todayKey = dayKey(new Date());
  const isCurrentMonth = month.getMonth() === new Date().getMonth() && month.getFullYear() === new Date().getFullYear();
  const title = month.getMonth() === 0 || isCurrentMonth ? `${monthName(month)} ${month.getFullYear()}` : monthName(month);

  return (
    <View style={styles.month}>
      <Text style={[styles.monthTitle, isCurrentMonth && styles.monthTitleCurrent]}>{title}</Text>
      <View style={styles.grid}>
        {monthCells(month).map((day, index) => {
          if (!day) return <View key={`blank-${index}`} style={[styles.cell, { width: cellWidth }]} />;
          const key = dayKey(day);
          const isSelected = key === selectedKey;
          const isToday = key === todayKey;
          const isFuture = isFutureDay(day);
          return (
            <Pressable
              key={key}
              disabled={isFuture}
              style={[styles.cell, { width: cellWidth }]}
              onPress={() => {
                Haptics.selectionAsync();
                onSelect(day);
              }}
            >
              <View style={[styles.circle, isToday && styles.circleToday, isSelected && !isToday && styles.circleSelected]}>
                <Text style={[styles.number, isToday && styles.numberToday, isFuture && styles.numberFuture]}>
                  {day.getDate()}
                </Text>
              </View>
              <View style={[styles.dot, daysWithSymptoms.has(key) && styles.dotVisible]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function MonthView({ selected, onSelect, daysWithSymptoms }: Props) {
  const cellWidth = useCellWidth();
  const selectedKey = dayKey(selected);
  // Newest first in an inverted list: opens on the current month, scroll up for older ones.
  const months = useMemo(() => {
    const current = startOfMonth(new Date());
    return Array.from({ length: MONTHS_OF_HISTORY }, (_, index) => addMonths(current, -index));
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.weekdayRow}>
        {WEEKDAY_LETTERS.map((letter, index) => (
          <Text key={index} style={[styles.weekday, { width: cellWidth }]}>{letter}</Text>
        ))}
      </View>
      <FlatList
        inverted
        data={months}
        keyExtractor={(month) => dayKey(month)}
        renderItem={({ item }) => (
          <MonthGrid month={item} selectedKey={selectedKey} onSelect={onSelect} daysWithSymptoms={daysWithSymptoms} cellWidth={cellWidth} />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const CIRCLE_SIZE = 36;

const styles = StyleSheet.create({
  container: { flex: 1 },
  weekdayRow: {
    flexDirection: 'row',
    paddingHorizontal: SIDE_PADDING,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  weekday: { textAlign: 'center', fontSize: 12, fontWeight: '600', color: colors.textMuted },
  list: { paddingHorizontal: SIDE_PADDING, paddingTop: 120 },
  month: { paddingTop: 20, paddingBottom: 4 },
  monthTitle: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 10, marginLeft: 12 },
  monthTitleCurrent: { color: colors.accentStrong },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', paddingVertical: 4, gap: 3 },
  circle: { width: CIRCLE_SIZE, height: CIRCLE_SIZE, borderRadius: CIRCLE_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  circleToday: { backgroundColor: colors.accent },
  circleSelected: { backgroundColor: colors.accentSoft },
  number: { fontSize: 18, fontWeight: '500', color: colors.text, fontVariant: ['tabular-nums'] },
  numberToday: { fontWeight: '800' },
  numberFuture: { color: '#C9C6CB' },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'transparent' },
  dotVisible: { backgroundColor: colors.accentStrong },
});
