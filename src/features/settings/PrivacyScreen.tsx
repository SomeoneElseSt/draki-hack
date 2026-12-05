import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Health, getHealth } from '../../lib/api';
import { colors, fonts } from '../../theme';

export function PrivacyScreen() {
  const [health, setHealth] = useState<Health | null>(null);

  useFocusEffect(
    useCallback(() => {
      getHealth().then((result) => setHealth(result.ok ? result.data : null));
    }, []),
  );

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.pageTitle}>Privacy</Text>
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
  pageTitle: { fontSize: 38, lineHeight: 44, fontFamily: fonts.displayBold, color: colors.text, marginBottom: 16 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120 },
  row: { paddingVertical: 16, gap: 4 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  label: { fontSize: 13, color: colors.textMuted },
  value: { fontSize: 20, fontFamily: fonts.display, color: colors.text },
});
