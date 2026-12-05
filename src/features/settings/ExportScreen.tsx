import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Symptom, listSymptoms } from '../../lib/api';
import { FormatKey, shareExport } from '../../lib/exportFormats';
import { colors, radius, fonts } from '../../theme';
import { ChoiceRow } from './ChoiceRow';
import {
  Answers, DEFAULT_ANSWERS, INTENT_OPTIONS, RECIPIENT_OPTIONS, REGION_OPTIONS, recommend,
} from './exportTree';
import { FormatCard } from './FormatCard';

export function ExportScreen() {
  const [answers, setAnswers] = useState<Answers>(DEFAULT_ANSWERS);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [busyFormat, setBusyFormat] = useState<FormatKey | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      listSymptoms().then((result) => {
        if (!result.ok) return setMessage(result.error);
        setSymptoms(result.data);
      });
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
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.pageTitle}>Export your data</Text>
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

      </ScrollView>
  );
}

// Shared with ChoiceRow so every section heading sits the same distance from its content.
const SECTION_GAP = 28;
const HEADING_GAP = 12;

const styles = StyleSheet.create({
  pageTitle: { fontSize: 38, lineHeight: 44, fontFamily: fonts.displayBold, color: colors.text, marginBottom: SECTION_GAP },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120 },
  // Questions and results are sibling sections on one spacing rhythm, not a bordered box beside a filled card.
  panel: { gap: SECTION_GAP },
  label: { fontSize: 22, fontFamily: fonts.display, color: colors.text, marginTop: SECTION_GAP, marginBottom: HEADING_GAP },
  cards: { gap: 12 },
  toggle: { alignSelf: 'center', paddingVertical: 14 },
  toggleText: { fontSize: 15, fontWeight: '600', color: colors.accentStrong },
  message: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: 8 },
});
