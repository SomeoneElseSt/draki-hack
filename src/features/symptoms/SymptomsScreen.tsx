import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Symptom, listSymptoms } from '../../lib/api';
import { dayKey, longDateLabel } from '../../lib/dates';
import { colors } from '../../theme';
import { SymptomPill } from './SymptomPill';
import { WeekStrip } from './WeekStrip';

export function SymptomsScreen() {
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [selected, setSelected] = useState(() => new Date());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>Symptoms</Text>
      <WeekStrip selected={selected} onSelect={setSelected} daysWithSymptoms={daysWithSymptoms} />
      <View style={styles.dateBar}>
        <Text style={styles.dateLabel}>{longDateLabel(selected)}</Text>
      </View>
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
  title: { fontSize: 34, fontWeight: '800', color: colors.text, marginTop: 12, marginBottom: 12, paddingHorizontal: 20 },
  dateBar: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dateLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  list: { padding: 16, paddingBottom: 120 },
  gap: { height: 10 },
  empty: { textAlign: 'center', color: colors.textMuted, fontSize: 15, marginTop: 40 },
});
