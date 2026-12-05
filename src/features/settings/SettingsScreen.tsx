import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Health, Symptom, getHealth, listSymptoms } from '../../lib/api';
import { FormatKey, shareExport } from '../../lib/exportFormats';
import { colors, radius } from '../../theme';
import { ChoiceRow } from './ChoiceRow';
import {
  Answers, DEFAULT_ANSWERS, INTENT_OPTIONS, RECIPIENT_OPTIONS, REGION_OPTIONS, recommend,
} from './exportTree';
import { FormatCard } from './FormatCard';

export function SettingsScreen() {
  const [answers, setAnswers] = useState<Answers>(DEFAULT_ANSWERS);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [busyFormat, setBusyFormat] = useState<FormatKey | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      listSymptoms().then((result) => {
        if (!result.ok) return setMessage(result.error);
        setSymptoms(result.data);
      });
      getHealth().then((result) => setHealth(result.ok ? result.data : null));
    }, []),
  );

  function answer<K extends keyof Answers>(key: K, value: Answers[K]) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAnswers((current) => ({ ...current, [key]: value }));
  }

  async function exportFormat(key: FormatKey) {
    if (symptoms.length === 0) return setMessage('Log a symptom first: there is nothing to export yet.');
    setBusyFormat(key);
    const error = await shareExport(key, symptoms);
    setBusyFormat(null);
    setMessage(error);
  }

  const { primary, alternatives } = recommend(answers);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Text style={styles.title}>Settings</Text>

        <Text style={styles.sectionTitle}>Export your data</Text>
        <Text style={styles.sectionHint}>
          Answer two questions and we'll pick the right format. Files are built on this phone from your {symptoms.length} logged symptom{symptoms.length === 1 ? '' : 's'}.
        </Text>

        <View style={styles.panel}>
          <ChoiceRow question="Who is it for?" options={RECIPIENT_OPTIONS} value={answers.recipient} onChange={(v) => answer('recipient', v)} />
          {answers.recipient === 'me' ? (
            <ChoiceRow question="What will you do with it?" options={INTENT_OPTIONS} value={answers.intent} onChange={(v) => answer('intent', v)} />
          ) : (
            <ChoiceRow question="Where is the doctor or clinic?" options={REGION_OPTIONS} value={answers.region} onChange={(v) => answer('region', v)} />
          )}
        </View>

        <Text style={styles.label}>Recommended</Text>
        <View style={styles.cards}>
          {primary.map((key, index) => (
            <FormatCard key={key} formatKey={key} recommended={index === 0} busy={busyFormat === key} onShare={() => exportFormat(key)} />
          ))}
        </View>

        {alternatives.length > 0 && (
          <Pressable
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setShowAlternatives(!showAlternatives);
            }}
            style={styles.toggle}
          >
            <Text style={styles.toggleText}>{showAlternatives ? 'Hide other formats' : 'Show other formats'}</Text>
          </Pressable>
        )}
        {showAlternatives && (
          <View style={styles.cards}>
            {alternatives.map((key) => (
              <FormatCard key={key} formatKey={key} recommended={false} busy={busyFormat === key} onShare={() => exportFormat(key)} />
            ))}
          </View>
        )}
        {message ? <Text style={styles.message}>{message}</Text> : null}

        <Text style={[styles.sectionTitle, styles.spaced]}>Privacy</Text>
        <View style={styles.panel}>
          <PrivacyRow label="Chat & logging model" value={health?.chatModel ?? '—'} />
          <PrivacyRow label="Transcription model" value={health?.transcribeModel ?? '—'} />
          <PrivacyRow label="Inference" value="End-to-end encrypted (TrustedRouter E2EE)" />
          <PrivacyRow label="Server" value={health ? 'Connected' : 'Not reachable'} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PrivacyRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.privacyRow}>
      <Text style={styles.privacyLabel}>{label}</Text>
      <Text style={styles.privacyValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  title: { fontSize: 34, fontWeight: '800', color: colors.text, marginTop: 12, marginBottom: 20 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: colors.text },
  spaced: { marginTop: 32 },
  sectionHint: { fontSize: 14, lineHeight: 20, color: colors.textMuted, marginTop: 4, marginBottom: 14 },
  panel: { backgroundColor: colors.background, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, padding: 16, gap: 18, marginTop: 10 },
  label: { fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 22, marginBottom: 10 },
  cards: { gap: 12 },
  toggle: { alignSelf: 'center', paddingVertical: 14 },
  toggleText: { fontSize: 15, fontWeight: '600', color: colors.accentStrong },
  message: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: 8 },
  privacyRow: { gap: 2 },
  privacyLabel: { fontSize: 13, color: colors.textMuted },
  privacyValue: { fontSize: 15, fontWeight: '600', color: colors.text },
});
