import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { useSymptoms } from '../../store/symptoms';
import { colors, radius } from '../../theme';
import { SymptomEntry } from '../../types/symptom';

function formatDate(iso: string) {
  const date = new Date(iso);
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

const SOURCE_ICON: Record<SymptomEntry['source'], string> = { chat: 'Chat', voice: 'Voice', watch: 'Watch' };

function SymptomCard({ entry }: { entry: SymptomEntry }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.source}>{SOURCE_ICON[entry.source]}</Text>
        <Text style={styles.date}>{formatDate(entry.createdAt)}</Text>
      </View>
      <Text style={styles.text}>{entry.text}</Text>
      {entry.summary && <Text style={styles.summary}>{entry.summary}</Text>}
      {entry.reports && entry.reports.length > 0 && (
        <View style={styles.reports}>
          <Text style={styles.reportsTitle}>What others reported</Text>
          {entry.reports.map((report) => (
            <Text key={report.url} style={styles.report}>
              · {report.excerpt} ({report.source})
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export function HomeScreen() {
  const symptoms = useSymptoms();
  const recent = symptoms.slice(0, 5);

  return (
    <Screen title="Heally">
      <Text style={styles.lede}>Your recent symptoms, and what people with similar symptoms reported.</Text>
      {recent.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Nothing logged yet</Text>
          <Text style={styles.emptyBody}>Open Chat and tell Heally how you feel.</Text>
        </View>
      ) : (
        <FlatList
          data={recent}
          keyExtractor={(entry) => entry.id}
          scrollEnabled={false}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <SymptomCard entry={item} />}
        />
      )}
      <Pressable style={styles.disclaimer}>
        <Text style={styles.disclaimerText}>
          Other people's reports are not a diagnosis. If something feels urgent, talk to a clinician.
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lede: { fontSize: 16, color: colors.textMuted, marginBottom: 20 },
  list: { gap: 12 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  source: { fontSize: 12, fontWeight: '700', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  date: { fontSize: 12, color: colors.textMuted },
  text: { fontSize: 16, color: colors.text, lineHeight: 22 },
  summary: { marginTop: 8, fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  reports: { marginTop: 12, gap: 4 },
  reportsTitle: { fontSize: 12, fontWeight: '700', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  report: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  empty: { paddingVertical: 40, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  emptyBody: { fontSize: 15, color: colors.textMuted },
  disclaimer: { marginTop: 24, padding: 16, borderRadius: radius.card, backgroundColor: colors.accentSoft },
  disclaimerText: { fontSize: 13, color: colors.text, lineHeight: 18 },
});
