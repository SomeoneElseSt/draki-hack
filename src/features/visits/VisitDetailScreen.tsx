import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Visit, getVisit } from '../../lib/api';
import { colors, fonts } from '../../theme';

function whenLabel(visit: Visit): string {
  const date = new Date(visit.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const minutes = Math.max(1, Math.round(visit.durationSeconds / 60));
  return `${date} · ${minutes} min`;
}

export function VisitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [visit, setVisit] = useState<Visit | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getVisit(id).then((result) => (result.ok ? setVisit(result.data) : setError(result.error)));
  }, [id]);

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!visit) return <ActivityIndicator style={styles.loading} color={colors.accentStrong} />;

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={styles.title}>{visit.title}</Text>
        <Text style={styles.meta}>{whenLabel(visit)}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Summary</Text>
        <View style={styles.group}>
          <Text style={styles.body}>{visit.summary}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Raw transcript</Text>
        <View style={styles.group}>
          <Text style={styles.transcript} selectable>{visit.transcript}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 120, gap: 28 },
  loading: { marginTop: 120 },
  error: { margin: 20, marginTop: 120, fontSize: 15, color: colors.textMuted },
  header: { gap: 4 },
  title: { fontSize: 34, lineHeight: 40, fontFamily: fonts.displayBold, color: colors.text },
  meta: { fontSize: 15, color: colors.textMuted },
  section: { gap: 8 },
  sectionTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700', color: colors.text },
  group: { backgroundColor: colors.surface, borderRadius: 14, padding: 16 },
  body: { fontSize: 17, lineHeight: 24, color: colors.text },
  transcript: { fontSize: 15, lineHeight: 22, color: colors.text },
});
