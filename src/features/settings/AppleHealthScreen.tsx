import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DailyVitals, latestVitals } from '../../lib/api';
import { colors, fonts, radius } from '../../theme';

const SECONDS_PER_HOUR = 3600;

type Latest = DailyVitals & { lastSyncedAt: string };

function sleepLabel(seconds: number | null): string {
  if (seconds === null) return 'No data';
  const hours = Math.floor(seconds / SECONDS_PER_HOUR);
  const minutes = Math.round((seconds % SECONDS_PER_HOUR) / 60);
  return `${hours}h ${minutes}m`;
}

function syncedLabel(iso: string): string {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function AppleHealthScreen() {
  const [latest, setLatest] = useState<Latest | null>(null);

  useFocusEffect(
    useCallback(() => {
      latestVitals().then((result) => setLatest(result.ok ? result.data : null));
    }, []),
  );

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.pageTitle}>Apple Health</Text>
      <Text style={styles.lead}>
        A Shortcut sends your steps, resting heart rate and sleep once a day. Chat can see the last two weeks.
      </Text>

      <View style={styles.card}>
        <View style={styles.statusRow}>
          <Text style={styles.status}>{latest ? `Last synced ${syncedLabel(latest.lastSyncedAt)}` : 'Not synced yet'}</Text>
        </View>
        {latest ? (
          <View style={styles.stats}>
            <Stat label="Steps" value={latest.steps?.toLocaleString('en-US') ?? 'No data'} />
            <Stat label="Resting HR" value={latest.restingHeartRate ? `${latest.restingHeartRate}` : 'No data'} />
            <Stat label="Sleep" value={sleepLabel(latest.sleepSeconds)} />
          </View>
        ) : null}
      </View>

      <Pressable onPress={() => Linking.openURL('shortcuts://')} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Text style={styles.buttonText}>Sync with Apple Health</Text>
      </Pressable>
      <Text style={styles.note}>Opens the Shortcuts app.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 20 },
  pageTitle: { fontSize: 38, lineHeight: 44, fontFamily: fonts.displayBold, color: colors.text },
  lead: { fontSize: 16, lineHeight: 23, color: colors.textMuted },
  card: { gap: 16 },
  statusRow: { flexDirection: 'row' },
  status: { fontSize: 15, color: colors.text },
  stats: { flexDirection: 'row', gap: 32 },
  stat: { gap: 2 },
  statValue: { fontSize: 24, fontFamily: fonts.displayBold, color: colors.text },
  statLabel: { fontSize: 12, color: colors.textMuted },
  button: {
    alignSelf: 'flex-start', paddingHorizontal: 26, height: 44, borderRadius: radius.pill, backgroundColor: colors.text,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonText: { fontSize: 16, fontWeight: '600', color: colors.background },
  pressed: { opacity: 0.7 },
  note: { fontSize: 13, color: colors.textMuted, marginTop: -8 },
});
