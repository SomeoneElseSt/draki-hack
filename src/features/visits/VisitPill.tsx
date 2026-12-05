import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { VisitSummary } from '../../lib/api';
import { timeLabel } from '../../lib/dates';
import { colors, radius } from '../../theme';

const ICON_SIZE = 48;

// Same shape as a symptom pill so the day reads as one list; the stethoscope marks it as a visit.
export function VisitPill({ visit }: { visit: VisitSummary }) {
  const minutes = Math.max(1, Math.round(visit.durationSeconds / 60));
  return (
    <Pressable onPress={() => router.push(`/visit/${visit.id}`)} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <View style={styles.icon}>
        <MaterialCommunityIcons name="stethoscope" size={24} color={colors.text} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>{visit.title}</Text>
        <Text style={styles.details}>Doctor visit · {minutes} min</Text>
      </View>
      <Text style={styles.time}>{timeLabel(visit.at)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.accentSoft, borderRadius: radius.pill, padding: 8, paddingRight: 20 },
  icon: { width: ICON_SIZE, height: ICON_SIZE, borderRadius: ICON_SIZE / 2, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  details: { fontSize: 13, color: colors.textMuted },
  time: { fontSize: 13, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
});
