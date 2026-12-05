import { StyleSheet, Text, View } from 'react-native';
import { Symptom, symptomTitle } from '../../lib/api';
import { timeLabel } from '../../lib/dates';
import { colors, radius } from '../../theme';
import { BodyMap } from './BodyMap';

const SOURCE_LABELS: Record<Symptom['source'], string> = {
  app: 'Logged',
  voice: 'Voice',
  watch: 'Watch',
  chat: 'Chat',
};

export function SymptomPill({ symptom }: { symptom: Symptom }) {
  const bodyText = [symptom.structured?.bodyArea, symptom.structured?.symptom, symptom.text].filter(Boolean).join(' ');
  const details = [symptom.structured?.bodyArea, symptom.structured?.duration].filter(Boolean).join(' · ');

  return (
    <View style={styles.pill}>
      <View style={styles.severity}>
        <BodyMap text={bodyText} size={46} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>{capitalize(symptomTitle(symptom))}</Text>
        {details ? <Text style={styles.details} numberOfLines={1}>{details}</Text> : null}
      </View>
      <View style={styles.meta}>
        <Text style={styles.time}>{timeLabel(symptom.at)}</Text>
        <Text style={styles.source}>{SOURCE_LABELS[symptom.source]}</Text>
      </View>
    </View>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const SEVERITY_SIZE = 48;

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    padding: 8,
    paddingRight: 20,
  },
  severity: {
    width: SEVERITY_SIZE,
    height: SEVERITY_SIZE,
    borderRadius: SEVERITY_SIZE / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  details: { fontSize: 13, color: colors.textMuted },
  meta: { alignItems: 'flex-end', gap: 2 },
  time: { fontSize: 13, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  source: { fontSize: 11, fontWeight: '600', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
});
