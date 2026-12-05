import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Symptom, getSymptom, symptomSeverity, symptomTitle } from '../../lib/api';
import { colors, fonts } from '../../theme';
import { BodyMap } from './BodyMap';
import { CommunityCard } from './CommunityCard';

const MAP_SIZE = 120;

const SOURCE_LABELS: Record<Symptom['source'], string> = { app: 'Logged', voice: 'Voice', watch: 'Watch', chat: 'Chat' };

function whenLabel(iso: string): string {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

export function SymptomDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [symptom, setSymptom] = useState<Symptom | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSymptom(id).then((result) => (result.ok ? setSymptom(result.data) : setError(result.error)));
  }, [id]);

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!symptom) return <ActivityIndicator style={styles.loading} color={colors.accentStrong} />;

  const severity = symptomSeverity(symptom);
  const structured = symptom.structured;
  const bodyText = [structured?.bodyArea, structured?.symptom, symptom.text].filter(Boolean).join(' ');

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.title}>{capitalize(symptomTitle(symptom))}</Text>

      <View style={styles.top}>
        <View style={styles.map}>
          <BodyMap text={bodyText} size={MAP_SIZE} />
        </View>
        <View style={styles.facts}>
          <Fact label="Logged" value={whenLabel(symptom.at)} />
          <Fact label="Severity" value={severity ? `${severity}/10` : 'Not noted'} />
          {structured?.bodyArea ? <Fact label="Where" value={capitalize(structured.bodyArea)} /> : null}
          {structured?.duration ? <Fact label="How long" value={capitalize(structured.duration)} /> : null}
          <Fact label="Via" value={SOURCE_LABELS[symptom.source]} />
        </View>
      </View>

      <View style={styles.quote}>
        <Text style={styles.sectionTitle}>In your words</Text>
        <View style={styles.group}>
          <Text style={styles.quoteText}>{symptom.text}</Text>
        </View>
      </View>

      <CommunityCard symptomId={symptom.id} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 120, gap: 28 },
  loading: { marginTop: 120 },
  error: { margin: 20, marginTop: 120, fontSize: 15, color: colors.textMuted },
  title: { fontSize: 38, lineHeight: 44, fontFamily: fonts.displayBold, color: colors.text },
  top: { flexDirection: 'row', gap: 18, alignItems: 'flex-start' },
  map: { width: MAP_SIZE + 16, height: MAP_SIZE + 36, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  facts: { flex: 1, gap: 10, paddingTop: 2 },
  fact: { gap: 1 },
  factLabel: { fontSize: 13, color: colors.textMuted },
  factValue: { fontSize: 15, fontWeight: '600', color: colors.text },
  quote: { gap: 8 },
  sectionTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700', color: colors.text },
  group: { backgroundColor: colors.surface, borderRadius: 14, padding: 16 },
  quoteText: { fontSize: 17, lineHeight: 24, color: colors.text },
});
