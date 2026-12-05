import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Health, getHealth } from '../../lib/api';
import { colors } from '../../theme';

export function PrivacyScreen() {
  const [health, setHealth] = useState<Health | null>(null);

  useFocusEffect(
    useCallback(() => {
      getHealth().then((result) => setHealth(result.ok ? result.data : null));
    }, []),
  );

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.lead}>
        Every model call runs on end-to-end encrypted inference. Web searches use generic phrases only, never your
        log, name or dates.
      </Text>
      <Row label="Inference" value="End-to-end encrypted (TrustedRouter E2EE)" />
      <Row label="Chat & logging model" value={health?.chatModel ?? '—'} />
      <Row label="Transcription model" value={health?.transcribeModel ?? '—'} />
      <Row label="Profile" value="Stored on this phone only" />
      <Row label="Server" value={health ? 'Connected' : 'Not reachable'} last />
    </ScrollView>
  );
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.divider]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  lead: { fontSize: 15, lineHeight: 21, color: colors.textMuted, marginTop: 8, marginBottom: 12 },
  row: { paddingVertical: 16, gap: 4 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  label: { fontSize: 13, color: colors.textMuted },
  value: { fontSize: 17, color: colors.text },
});
