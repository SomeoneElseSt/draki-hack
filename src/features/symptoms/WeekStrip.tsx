import { useMemo, useRef } from 'react';
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DAYS_PER_WEEK, addDays, dayKey, startOfWeek, weekDays } from '../../lib/dates';
import { colors } from '../../theme';

const WEEKS_OF_HISTORY = 52;
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type Props = {
  selected: Date;
  onSelect: (date: Date) => void;
  daysWithSymptoms: Set<string>;
};

export function WeekStrip({ selected, onSelect, daysWithSymptoms }: Props) {
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Date>>(null);
  const todayKey = dayKey(new Date());
  const selectedKey = dayKey(selected);

  // Oldest week first, current week last, so swiping right goes back in time.
  const weeks = useMemo(() => {
    const current = startOfWeek(new Date());
    return Array.from({ length: WEEKS_OF_HISTORY }, (_, index) =>
      addDays(current, (index - (WEEKS_OF_HISTORY - 1)) * DAYS_PER_WEEK),
    );
  }, []);

  function onWeekSettled(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    const week = weeks[index];
    if (!week) return;
    // Keep the same weekday selected when paging between weeks, but never jump into the future.
    const candidate = addDays(week, selected.getDay());
    onSelect(candidate > new Date() ? new Date() : candidate);
  }

  function renderWeek({ item: weekStart }: { item: Date }) {
    return (
      <View style={[styles.week, { width }]}>
        {weekDays(weekStart).map((day) => {
          const key = dayKey(day);
          const isSelected = key === selectedKey;
          const isToday = key === todayKey;
          const isFuture = day > new Date() && !isToday;
          return (
            <Pressable
              key={key}
              disabled={isFuture}
              onPress={() => {
                Haptics.selectionAsync();
                onSelect(day);
              }}
              style={styles.day}
            >
              <Text style={styles.letter}>{WEEKDAY_LETTERS[day.getDay()]}</Text>
              <View style={[styles.circle, isSelected && styles.circleSelected]}>
                <Text style={[styles.number, isToday && styles.numberToday, isSelected && styles.numberSelected, isFuture && styles.numberFuture]}>
                  {day.getDate()}
                </Text>
              </View>
              <View style={[styles.dot, daysWithSymptoms.has(key) && styles.dotVisible]} />
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <FlatList
      ref={listRef}
      data={weeks}
      horizontal
      style={styles.strip}
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      keyExtractor={(week) => dayKey(week)}
      renderItem={renderWeek}
      initialScrollIndex={weeks.length - 1}
      getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
      onMomentumScrollEnd={onWeekSettled}
    />
  );
}

const CIRCLE_SIZE = 40;

const styles = StyleSheet.create({
  // A horizontal FlatList stretches to fill vertical space unless told not to.
  strip: { flexGrow: 0 },
  week: { flexDirection: 'row', paddingHorizontal: 8 },
  day: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4 },
  letter: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  circle: { width: CIRCLE_SIZE, height: CIRCLE_SIZE, borderRadius: CIRCLE_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  circleSelected: { backgroundColor: colors.accent },
  number: { fontSize: 19, fontWeight: '500', color: colors.text, fontVariant: ['tabular-nums'] },
  numberToday: { fontWeight: '800' },
  numberSelected: { fontWeight: '800', color: colors.text },
  numberFuture: { color: '#C9C6CB' },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'transparent' },
  dotVisible: { backgroundColor: colors.accentStrong },
});
