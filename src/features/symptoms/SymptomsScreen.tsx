import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, LayoutAnimation, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Symptom, listSymptoms } from '../../lib/api';
import { dayKey, monthName } from '../../lib/dates';
import { MonthView } from './MonthView';
import { colors } from '../../theme';
import { SymptomPill } from './SymptomPill';
import { WeekStrip } from './WeekStrip';

export function SymptomsScreen() {
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [selected, setSelected] = useState(() => new Date());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'month' | 'day'>('day');

  const load = useCallback(async () => {
    setLoading(true);
    const result = await listSymptoms();
    setLoading(false);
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

  const byDay = useMemo(() => {
    const groups = new Map<string, Symptom[]>();
    for (const symptom of symptoms) {
      const key = dayKey(new Date(symptom.at));
      groups.set(key, [...(groups.get(key) ?? []), symptom]);
    }
    return groups;
  }, [symptoms]);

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
        <Text style={styles.title}>Symptoms</Text>
        <MonthView selected={selected} onSelect={openDay} daysWithSymptoms={daysWithSymptoms} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Pressable style={styles.back} onPress={() => switchMode('month')} hitSlop={12}>
        <Ionicons name="chevron-back" size={24} color={colors.accentStrong} />
        <Text style={styles.backLabel}>{monthName(selected)}</Text>
      </Pressable>
      <Text style={styles.title}>Symptoms</Text>
      <WeekStrip selected={selected} onSelect={setSelected} daysWithSymptoms={daysWithSymptoms} />
      <View style={styles.divider} />
      <FlatList
        data={daySymptoms}
        keyExtractor={(symptom) => symptom.id}
        renderItem={({ item }) => <SymptomPill symptom={item} />}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accentStrong} />}
        ListEmptyComponent={
          <Text style={styles.empty}>{error ?? (loading ? '' : 'Nothing logged this day.')}</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: 34, fontWeight: '800', color: colors.text, marginTop: 4, marginBottom: 12, paddingHorizontal: 20 },
  back: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, alignSelf: 'flex-start' },
  backLabel: { fontSize: 17, color: colors.accentStrong, fontWeight: '500' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginTop: 8 },
  list: { padding: 16, paddingBottom: 120 },
  gap: { height: 10 },
  empty: { textAlign: 'center', color: colors.textMuted, fontSize: 15, marginTop: 40 },
});
