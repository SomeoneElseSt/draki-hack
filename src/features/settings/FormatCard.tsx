import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EXPORT_FORMATS, FormatKey } from '../../lib/exportFormats';
import { colors, radius } from '../../theme';

type Props = { formatKey: FormatKey; recommended: boolean; busy: boolean; onShare: () => void };

export function FormatCard({ formatKey, recommended, busy, onShare }: Props) {
  const format = EXPORT_FORMATS[formatKey];
  return (
    <View style={[styles.card, recommended && styles.cardRecommended]}>
      <View style={styles.header}>
        <Text style={styles.name}>{format.name}</Text>
        <View style={styles.badge}><Text style={styles.badgeText}>{format.ext}</Text></View>
      </View>
      <Text style={styles.plain}>{format.plain}</Text>
      <Pressable
        disabled={busy}
        onPress={onShare}
        style={({ pressed }) => [styles.button, recommended && styles.buttonPrimary, (pressed || busy) && styles.buttonPressed]}
      >
        <Ionicons name="share-outline" size={17} color={colors.text} />
        <Text style={styles.buttonText}>{busy ? 'Preparing…' : 'Export'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: 16, gap: 8 },
  cardRecommended: { backgroundColor: colors.accentSoft },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: 17, fontWeight: '800', color: colors.text },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.06)' },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.3 },
  plain: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  button: {
    marginTop: 4, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 11, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.06)',
  },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonPressed: { opacity: 0.7 },
  buttonText: { fontSize: 15, fontWeight: '700', color: colors.text },
});
