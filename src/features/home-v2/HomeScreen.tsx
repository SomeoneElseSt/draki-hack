import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogSymptomButton } from '../../components/LogSymptomButton';
import { Enrichment, Symptom, latestEnrichment, listSymptoms, runEnrichment } from '../../lib/api';
import { colors } from '../../theme';
import { SymptomPill } from '../symptoms/SymptomPill';
import { PossibilityCard } from './PossibilityCard';

const RECENT_COUNT = 4;
// Measured on device: 64 left a ~52pt gap; 22 sits the button ~10pt above the floating tab bar.
const TAB_BAR_CLEARANCE = 22;

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [enrichment, setEnrichment] = useState<Enrichment | null>(null);
  const [enriching, setEnriching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const lastEnrichedFor = useRef<string | null>(null);

  // Show the cached result at once, then refresh it in the background when new symptoms arrived.
  const load = useCallback(async () => {
    const [symptomResult, cached] = await Promise.all([listSymptoms(), latestEnrichment()]);
    if (symptomResult.ok) setSymptoms(symptomResult.data);
    if (cached.ok) setEnrichment(cached.data);

    const newest = symptomResult.ok ? symptomResult.data[0]?.id ?? null : null;
    const alreadyCovered = cached.ok && newest !== null && cached.data.basedOn.includes(newest);
    if (!newest || alreadyCovered || lastEnrichedFor.current === newest) return;

    lastEnrichedFor.current = newest;
    setEnriching(true);
    const fresh = await runEnrichment();
    setEnriching(false);
    if (fresh.ok) setEnrichment(fresh.data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function pullToRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullToRefresh} tintColor={colors.accentStrong} />}
      >
        <Text style={styles.title}>Hi Stiven</Text>

        <View style={styles.sectionHeader}>
          <Text style={styles.section}>People with similar symptoms</Text>
          {enriching ? <ActivityIndicator size="small" color={colors.accentStrong} /> : null}
        </View>
        {enrichment ? (
          <View style={styles.stack}>
            <Text style={styles.overview}>{enrichment.overview}</Text>
            {enrichment.possibilities.map((possibility) => (
              <PossibilityCard key={possibility.label} possibility={possibility} />
            ))}
            <Text style={styles.disclaimer}>{enrichment.disclaimer}</Text>
          </View>
        ) : (
          <Text style={styles.muted}>{enriching ? 'Looking…' : 'Log a symptom to see what others reported.'}</Text>
        )}

        <Text style={[styles.section, styles.spaced]}>Recent</Text>
        <View style={styles.stack}>
          {symptoms.slice(0, RECENT_COUNT).map((symptom) => <SymptomPill key={symptom.id} symptom={symptom} />)}
        </View>
      </ScrollView>

      <View style={[styles.fab, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]}>
        <LogSymptomButton onPress={() => router.push('/log')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 160 },
  title: { fontSize: 34, fontWeight: '800', color: colors.text, marginTop: 12, marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  section: { fontSize: 20, fontWeight: '800', color: colors.text },
  spaced: { marginTop: 32, marginBottom: 12 },
  stack: { gap: 10 },
  overview: { fontSize: 16, lineHeight: 23, color: colors.text, marginBottom: 4 },
  disclaimer: { fontSize: 12, lineHeight: 17, color: colors.textMuted, marginTop: 4 },
  muted: { fontSize: 15, color: colors.textMuted },
  fab: { position: 'absolute', right: 20 },
});
