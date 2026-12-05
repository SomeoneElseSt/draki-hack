import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { DAYS_PER_WEEK, addMonths, dayKey, daysInMonth, isFutureDay, monthName, startOfMonth } from '../../lib/dates';
import { colors, fonts } from '../../theme';

const MONTHS_OF_HISTORY = 24;
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const SIDE_PADDING = 8;
const CIRCLE_SIZE = 36;
const DOT_SIZE = 5;
const CELL_GAP = 3;
const CELL_PADDING = 4;
const CELL_CHROME = CELL_PADDING * 2 + CELL_GAP + DOT_SIZE;
const MAX_ROW_HEIGHT = CELL_CHROME + CIRCLE_SIZE;
const MIN_ROW_HEIGHT = CELL_CHROME + 26;
// Height of the floating native tab bar above the bottom inset.
const TAB_BAR_HEIGHT = 64;
const TITLE_LINE = 28;
const TITLE_GAP = 10;
const MONTH_PADDING_TOP = 20;
const MONTH_PADDING_BOTTOM = 4;

// Fixed heights let the list jump straight to the current month without measuring every month first.
function circleSize(rowHeight: number) {
  const size = rowHeight - CELL_CHROME;
  return { width: size, height: size, borderRadius: size / 2 };
}

function monthRows(month: Date): number {
  return Math.ceil((month.getDay() + daysInMonth(month)) / DAYS_PER_WEEK);
}

const MONTH_CHROME = MONTH_PADDING_TOP + TITLE_LINE + TITLE_GAP + MONTH_PADDING_BOTTOM;

function monthHeight(month: Date, rowHeight: number): number {
  return MONTH_CHROME + monthRows(month) * rowHeight;
}

// Pixel widths keep exactly seven columns regardless of the list's content box.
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

function MonthGrid({ month, selectedKey, onSelect, daysWithSymptoms, cellWidth, rowHeight }: {
  cellWidth: number;
  rowHeight: number;
  month: Date;
  selectedKey: string;
  onSelect: (date: Date) => void;
  daysWithSymptoms: Set<string>;
}) {
  const todayKey = dayKey(new Date());
  const isCurrentMonth = month.getMonth() === new Date().getMonth() && month.getFullYear() === new Date().getFullYear();
  const title = month.getMonth() === 0 || isCurrentMonth ? `${monthName(month)} ${month.getFullYear()}` : monthName(month);

  return (
    <View style={[styles.month, { height: monthHeight(month, rowHeight) }]}>
      <Text style={[styles.monthTitle, isCurrentMonth && styles.monthTitleCurrent]}>{title}</Text>
      <View style={styles.grid}>
        {monthCells(month).map((day, index) => {
          if (!day) return <View key={`blank-${index}`} style={[styles.cell, { width: cellWidth, height: rowHeight }]} />;
          const key = dayKey(day);
          const isSelected = key === selectedKey;
          const isToday = key === todayKey;
          const isFuture = isFutureDay(day);
          return (
            <Pressable
              key={key}
              disabled={isFuture}
              style={[styles.cell, { width: cellWidth, height: rowHeight }]}
              onPress={() => {
                Haptics.selectionAsync();
                onSelect(day);
              }}
            >
              <View style={[styles.circle, circleSize(rowHeight), isToday && styles.circleToday, isSelected && !isToday && styles.circleSelected]}>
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
  const [listHeight, setListHeight] = useState(0);
  // Oldest first, current month last; scroll up for older ones.
  const months = useMemo(() => {
    const current = startOfMonth(new Date());
    return Array.from({ length: MONTHS_OF_HISTORY }, (_, index) => addMonths(current, index - MONTHS_OF_HISTORY + 1));
  }, []);
  const currentMonth = months[months.length - 1];
  const previousMonth = months[months.length - 2];
  const insets = useSafeAreaInsets();
  const bottomClearance = insets.bottom + TAB_BAR_HEIGHT;
  // Opens on last month and this month, sized so both fit whole above the tab bar.
  const rowHeight = useMemo(() => {
    if (listHeight === 0) return MAX_ROW_HEIGHT;
    const rows = monthRows(previousMonth) + monthRows(currentMonth);
    const fitted = (listHeight - bottomClearance - MONTH_CHROME * 2) / rows;
    return Math.min(MAX_ROW_HEIGHT, Math.max(MIN_ROW_HEIGHT, fitted));
  }, [listHeight, bottomClearance, previousMonth, currentMonth]);
  const offsets = useMemo(() => {
    let offset = 0;
    return months.map((month) => {
      const start = offset;
      offset += monthHeight(month, rowHeight);
      return start;
    });
  }, [months, rowHeight]);
  const listRef = useRef<FlatList<Date>>(null);

  // The footer that lets the current month reach the top only exists once the list knows its height.
  useEffect(() => {
    if (listHeight === 0) return;
    listRef.current?.scrollToOffset({ offset: offsets[offsets.length - 2], animated: false });
  }, [listHeight, offsets]);

  return (
    <View style={styles.container}>
      <View style={styles.weekdayRow}>
        {WEEKDAY_LETTERS.map((letter, index) => (
          <Text key={index} style={[styles.weekday, { width: cellWidth }]}>{letter}</Text>
        ))}
      </View>
      <FlatList
        ref={listRef}
        data={months}
        // Opens with the current month's title at the top, like Calendar, rather than a half-cut previous month.
        initialScrollIndex={months.length - 1}
        getItemLayout={(_, index) => ({ length: monthHeight(months[index], rowHeight), offset: offsets[index], index })}
        onLayout={(event) => setListHeight((current) => current || event.nativeEvent.layout.height)}
        ListFooterComponent={<View style={{ height: bottomClearance }} />}
        keyExtractor={(month) => dayKey(month)}
        renderItem={({ item }) => (
          <MonthGrid
            month={item}
            selectedKey={selectedKey}
            onSelect={onSelect}
            daysWithSymptoms={daysWithSymptoms}
            cellWidth={cellWidth}
            rowHeight={rowHeight}
          />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}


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
  list: { paddingHorizontal: SIDE_PADDING },
  month: { paddingTop: MONTH_PADDING_TOP, paddingBottom: MONTH_PADDING_BOTTOM },
  monthTitle: { fontSize: 26, lineHeight: TITLE_LINE, fontFamily: fonts.display, color: colors.text, marginBottom: TITLE_GAP, marginLeft: 12 },
  monthTitleCurrent: { color: colors.accentStrong },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', paddingVertical: CELL_PADDING, gap: CELL_GAP },
  circle: { width: CIRCLE_SIZE, height: CIRCLE_SIZE, borderRadius: CIRCLE_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  circleToday: { backgroundColor: colors.accent },
  circleSelected: { backgroundColor: colors.accentSoft },
  number: { fontSize: 18, fontWeight: '500', color: colors.text, fontVariant: ['tabular-nums'] },
  numberToday: { fontWeight: '800' },
  numberFuture: { color: '#C9C6CB' },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2, backgroundColor: 'transparent' },
  dotVisible: { backgroundColor: colors.accentStrong },
});
