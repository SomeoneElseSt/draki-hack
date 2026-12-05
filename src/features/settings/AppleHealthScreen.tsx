import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DailyVitals, latestVitals } from '../../lib/api';
import { colors, fonts, radius } from '../../theme';

const SECONDS_PER_HOUR = 3600;

type Latest = DailyVitals & { lastSyncedAt: string };

function sleepLabel(seconds: number | null): string {
  if (seconds === null) return '—';
  const hours = Math.floor(seconds / SECONDS_PER_HOUR);
  const minutes = Math.round((seconds % SECONDS_PER_HOUR) / 60);
  return `${hours}h ${minutes}m`;
}

function syncedLabel(iso: string): string {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function Stat({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={20} color={colors.accentStrong} />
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
        Once a day, a Shortcut sends your steps, resting heart rate and sleep to Heally, so chat can connect them with
        how you feel.
      </Text>

      <View style={styles.card}>
        <View style={styles.statusRow}>
          <View style={[styles.dot, latest ? styles.dotOn : styles.dotOff]} />
          <Text style={styles.status}>{latest ? `Last synced ${syncedLabel(latest.lastSyncedAt)}` : 'Not synced yet'}</Text>
        </View>
        {latest ? (
          <View style={styles.stats}>
            <Stat icon="footsteps" label="Steps" value={latest.steps?.toLocaleString('en-US') ?? '—'} />
            <Stat icon="heart" label="Resting HR" value={latest.restingHeartRate ? `${latest.restingHeartRate}` : '—'} />
            <Stat icon="moon" label="Sleep" value={sleepLabel(latest.sleepSeconds)} />
          </View>
        ) : null}
      </View>

      <Pressable onPress={() => Linking.openURL('shortcuts://')} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Ionicons name="sync" size={18} color={colors.background} />
        <Text style={styles.buttonText}>Sync with Apple Health</Text>
      </Pressable>
      <Text style={styles.note}>Opens Shortcuts. Health data goes only to your Heally server.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120, gap: 20 },
  pageTitle: { fontSize: 38, lineHeight: 44, fontFamily: fonts.displayBold, color: colors.text },
  lead: { fontSize: 16, lineHeight: 23, color: colors.textMuted },
  card: { backgroundColor: colors.accentSoft, borderRadius: 28, padding: 20, gap: 18 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotOn: { backgroundColor: '#34C759' },
  dotOff: { backgroundColor: colors.textMuted },
  status: { fontSize: 15, fontWeight: '600', color: colors.text },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 24, fontFamily: fonts.displayBold, color: colors.text },
  statLabel: { fontSize: 12, color: colors.textMuted },
  button: {
    height: 52, borderRadius: radius.pill, backgroundColor: colors.text,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonText: { fontSize: 16, fontWeight: '600', color: colors.background },
  pressed: { opacity: 0.7 },
  note: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: -8 },
});
