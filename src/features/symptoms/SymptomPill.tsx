import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Symptom, symptomTitle } from '../../lib/api';
import { timeLabel } from '../../lib/dates';
import { colors, radius } from '../../theme';
import { BodyMap, sideFor } from './BodyMap';

export function SymptomPill({ symptom }: { symptom: Symptom }) {
  const bodyText = [symptom.structured?.bodyArea, symptom.structured?.symptom, symptom.text].filter(Boolean).join(' ');
  const details = withSide(symptom.structured?.bodyArea, symptom.text);

  return (
    <Pressable onPress={() => router.push(`/symptom/${symptom.id}`)} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <View style={styles.severity}>
        <BodyMap text={bodyText} size={46} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>{capitalize(symptomTitle(symptom))}</Text>
        {details ? <Text style={styles.details} numberOfLines={1}>{capitalize(details)}</Text> : null}
      </View>
      <View style={styles.meta}>
        <Text style={styles.time}>{timeLabel(symptom.at)}</Text>
      </View>
    </Pressable>
  );
}

// The structured body area sometimes drops the side the user mentioned ("knee" for "my left knee").
function withSide(bodyArea: string | null | undefined, text: string): string | null {
  if (!bodyArea) return null;
  const side = sideFor(text);
  if (!side || sideFor(bodyArea)) return bodyArea;
  return `${side} ${bodyArea}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const SEVERITY_SIZE = 48;

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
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
});
