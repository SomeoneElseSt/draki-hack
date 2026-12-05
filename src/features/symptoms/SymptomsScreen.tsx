import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, LayoutAnimation, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { GlassIconButton } from '../../components/GlassIconButton';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Symptom, VisitSummary, listSymptoms, listVisits } from '../../lib/api';
import { VisitPill } from '../visits/VisitPill';
import { dayKey } from '../../lib/dates';
import { MonthView } from './MonthView';
import { colors, fonts } from '../../theme';
import { SymptomPill } from './SymptomPill';
import { WeekStrip } from './WeekStrip';

type HistoryItem = { kind: 'symptom'; at: string; symptom: Symptom } | { kind: 'visit'; at: string; visit: VisitSummary };

export function SymptomsScreen() {
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [visits, setVisits] = useState<VisitSummary[]>([]);
  const [selected, setSelected] = useState(() => new Date());
  // Only a user pull shows the spinner; refetching on tab focus is silent so the list doesn't jump.
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'month' | 'day'>('day');
  // Home links here with ?day=YYYY-MM-DD to open that day.
  const { day } = useLocalSearchParams<{ day?: string }>();

  useEffect(() => {
    if (!day) return;
    setSelected(new Date(`${day}T12:00:00`));
    setMode('day');
  }, [day]);

  const load = useCallback(async () => {
    // Visits are optional: if that call fails the symptom list still shows.
    listVisits().then((visitResult) => visitResult.ok && setVisits(visitResult.data));
    const result = await listSymptoms();
    setLoaded(true);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setSymptoms(result.data);
  }, []);

  // Refetch whenever the tab comes into view, so new logs from chat or the watch show up.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const pullToRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]
  );

  const byDay = useMemo(() => {
    const items: HistoryItem[] = [
      ...symptoms.map((symptom): HistoryItem => ({ kind: 'symptom', at: symptom.at, symptom })),
      ...visits.map((visit): HistoryItem => ({ kind: 'visit', at: visit.at, visit })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    const groups = new Map<string, HistoryItem[]>();
    for (const item of items) {
      const key = dayKey(new Date(item.at));
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return groups;
  }, [symptoms, visits]);

  const daysWithSymptoms = useMemo(() => new Set(byDay.keys()), [byDay]);
  const daySymptoms = byDay.get(dayKey(selected)) ?? [];

  function switchMode(next: 'month' | 'day') {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setMode(next);
  }

  function openDay(date: Date) {
    setSelected(date);
    switchMode('day');
  }

  if (mode === 'month') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>History</Text>
          <GlassIconButton icon="list" accessibilityLabel="Back to day view" onPress={() => switchMode('day')} />
        </View>
        <MonthView selected={selected} onSelect={openDay} daysWithSymptoms={daysWithSymptoms} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        <GlassIconButton icon="calendar-outline" accessibilityLabel="Open calendar" onPress={() => switchMode('month')} />
      </View>
      <WeekStrip selected={selected} onSelect={setSelected} daysWithSymptoms={daysWithSymptoms} />
      <View style={styles.divider} />
      <FlatList
        data={daySymptoms}
        keyExtractor={(item) => (item.kind === 'symptom' ? item.symptom.id : item.visit.id)}
        renderItem={({ item }) => (item.kind === 'symptom' ? <SymptomPill symptom={item.symptom} /> : <VisitPill visit={item.visit} />)}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullToRefresh} tintColor={colors.accentStrong} />}
        ListEmptyComponent={
          <Text style={styles.empty}>{error ?? (loaded ? 'Nothing logged this day.' : '')}</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: 40, fontFamily: fonts.display, color: colors.text, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 20, marginTop: 12, marginBottom: 12 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginTop: 8 },
  list: { padding: 16, paddingBottom: 120 },
  gap: { height: 10 },
  empty: { textAlign: 'center', color: colors.textMuted, fontSize: 15, marginTop: 40 },
});
