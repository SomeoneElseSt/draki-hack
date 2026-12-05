import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MicButton } from '../../components/MicButton';
import { PulseOrb } from '../../components/PulseOrb';
import { Symptom, createSymptom, symptomSeverity, symptomTitle } from '../../lib/api';
import { useDictation } from '../../lib/useDictation';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';
import { colors, radius, fonts } from '../../theme';
import { RecordVisit } from './RecordVisit';

type Mode = 'symptom' | 'visit';

const MODES: { mode: Mode; label: string }[] = [
  { mode: 'symptom', label: 'Log a symptom' },
  { mode: 'visit', label: 'Record a visit' },
];

function ModePicker({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <View style={styles.picker}>
      {MODES.map((option) => (
        <Pressable
          key={option.mode}
          accessibilityRole="tab"
          accessibilityState={{ selected: option.mode === mode }}
          onPress={() => {
            if (option.mode === mode) return;
            Haptics.selectionAsync();
            onChange(option.mode);
          }}
          style={[styles.segment, option.mode === mode && styles.segmentSelected]}
        >
          <Text style={[styles.segmentText, option.mode === mode && styles.segmentTextSelected]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type Phase = { kind: 'compose' } | { kind: 'saving' } | { kind: 'done'; symptom: Symptom };

function closeSheet() {
  Keyboard.dismiss();
  router.back();
}

export function LogSymptomSheet() {
  // The form sheet doesn't move for the keyboard, so pad its bottom by the keyboard's height.
  const keyboardHeight = useKeyboardHeight();
  const [phase, setPhase] = useState<Phase>({ kind: 'compose' });
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Home's "Record visit" action opens the sheet with ?mode=visit.
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'visit' ? 'visit' : 'symptom');
  const dictation = useDictation((spoken) => setText((current) => (current ? `${current} ${spoken}` : spoken)));

  async function submit() {
    const trimmed = text.trim();
    if (!trimmed) return;
    setError(null);
    setPhase({ kind: 'saving' });
    const result = await createSymptom(trimmed, null);
    if (!result.ok) {
      setError(result.error);
      return setPhase({ kind: 'compose' });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setPhase({ kind: 'done', symptom: result.data });
  }

  if (phase.kind === 'saving') {
    return (
      <View style={[styles.sheet, styles.center]}>
        <PulseOrb />
        <Text style={styles.status}>Making sense of it…</Text>
      </View>
    );
  }

  if (phase.kind === 'done') return <Confirmation symptom={phase.symptom} />;

  const canSubmit = text.trim().length > 0 && dictation.state === 'idle';

  function changeMode(next: Mode) {
    Keyboard.dismiss();
    setMode(next);
  }

  if (mode === 'visit') {
    return (
      <View style={styles.sheet}>
        <Pressable accessibilityLabel="Close" style={styles.grabberHitArea} onPress={closeSheet} />
        <ModePicker mode={mode} onChange={changeMode} />
        <RecordVisit />
      </View>
    );
  }

  return (
    <View style={[styles.sheet, keyboardHeight > 0 && { paddingBottom: keyboardHeight + 12 }]}>
      {/* With the keyboard up the sheet only closes after a drag past it; tapping the grabber closes it at once. */}
      <Pressable accessibilityLabel="Close" style={styles.grabberHitArea} onPress={closeSheet} />
      <ModePicker mode={mode} onChange={changeMode} />
      <Text style={styles.title}>How are you feeling?</Text>
      <TextInput
        style={styles.input}
        placeholder={dictation.state === 'recording' ? 'Listening…' : 'e.g. coughing with phlegm since Monday, worse at night'}
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
      />
      {error || dictation.error ? <Text style={styles.error}>{error ?? dictation.error}</Text> : null}
      <View style={styles.actions}>
        <MicButton state={dictation.state} onPress={dictation.toggle} />
        <Pressable
          accessibilityLabel="Log symptom"
          disabled={!canSubmit}
          onPress={submit}
          style={[styles.send, !canSubmit && styles.sendDisabled]}
        >
          <Ionicons name="arrow-up" size={24} color={colors.background} />
        </Pressable>
      </View>
    </View>
  );
}

function Confirmation({ symptom }: { symptom: Symptom }) {
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
  }, [pop]);

  const severity = symptomSeverity(symptom);
  const details = [symptom.structured?.bodyArea, symptom.structured?.duration, severity ? `${severity}/10` : null].filter(Boolean);

  return (
    <View style={[styles.sheet, styles.center]}>
      <Animated.View style={[styles.check, { transform: [{ scale: pop }] }]}>
        <Ionicons name="checkmark" size={44} color={colors.text} />
      </Animated.View>
      <Text style={styles.title}>Logged</Text>
      <Animated.View
        style={[
          styles.card,
          { opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
        ]}
      >
        <Text style={styles.cardTitle}>{capitalize(symptomTitle(symptom))}</Text>
        {details.length ? <Text style={styles.cardDetails}>{details.join(' · ')}</Text> : null}
        {symptom.structured?.summary ? <Text style={styles.cardSummary}>{symptom.structured.summary}</Text> : null}
      </Animated.View>
      <Pressable style={styles.done} onPress={() => router.back()}>
        <Text style={styles.doneText}>Done</Text>
      </Pressable>
    </View>
  );
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const SEND_SIZE = 48;
const CHECK_SIZE = 84;

const styles = StyleSheet.create({
  picker: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 3, marginBottom: 8 },
  segment: { flex: 1, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { backgroundColor: colors.background, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  segmentText: { fontSize: 14, fontWeight: '500', color: colors.textMuted },
  segmentTextSelected: { color: colors.text, fontWeight: '600' },
  grabberHitArea: { position: 'absolute', top: 0, left: 0, right: 0, height: 28, zIndex: 1 },
  sheet: { flex: 1, padding: 24, paddingTop: 32, paddingBottom: 28, backgroundColor: colors.background, gap: 12 },
  center: { alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 32, fontFamily: fonts.display, color: colors.text },
  // Fills the sheet so the mic and send buttons sit at its bottom edge.
  input: {
    flex: 1, minHeight: 120, fontSize: 19, lineHeight: 26, color: colors.text, textAlignVertical: 'top',
    backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14,
  },
  error: { color: '#C0392B', fontSize: 14 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  send: { width: SEND_SIZE, height: SEND_SIZE, borderRadius: SEND_SIZE / 2, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.2 },
  status: { fontSize: 17, fontWeight: '600', color: colors.text },
  check: { width: CHECK_SIZE, height: CHECK_SIZE, borderRadius: CHECK_SIZE / 2, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  card: { alignSelf: 'stretch', backgroundColor: colors.accentSoft, borderRadius: radius.card, padding: 18, gap: 4 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  cardDetails: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  cardSummary: { fontSize: 15, lineHeight: 21, color: colors.text, marginTop: 4 },
  done: { marginTop: 8, paddingHorizontal: 40, paddingVertical: 14, borderRadius: radius.pill, backgroundColor: colors.text },
  doneText: { fontSize: 16, fontWeight: '700', color: colors.background },
});
