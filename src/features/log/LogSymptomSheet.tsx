import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { createSymptom } from '../../lib/api';
import { colors, radius } from '../../theme';

const SEVERITY_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Placeholder logger until the full design lands: free text plus optional severity.
export function LogSymptomSheet() {
  const [text, setText] = useState('');
  const [severity, setSeverity] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!text.trim()) return;
    setSaving(true);
    const result = await createSymptom(text.trim(), severity);
    setSaving(false);
    if (!result.ok) return setError(result.error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  }

  return (
    <View style={styles.sheet}>
      <Text style={styles.title}>Log symptom</Text>
      <TextInput
        style={styles.input}
        placeholder="What's going on? e.g. coughing with phlegm since Monday"
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
      />
      <Text style={styles.label}>How bad is it? (optional)</Text>
      <View style={styles.levels}>
        {SEVERITY_LEVELS.map((level) => (
          <Pressable
            key={level}
            onPress={() => {
              Haptics.selectionAsync();
              setSeverity(severity === level ? null : level);
            }}
            style={[styles.level, severity === level && styles.levelOn]}
          >
            <Text style={styles.levelText}>{level}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={saving || !text.trim()} onPress={save} style={[styles.save, (saving || !text.trim()) && styles.saveDisabled]}>
        <Text style={styles.saveText}>{saving ? 'Saving…' : 'Log it'}</Text>
      </Pressable>
    </View>
  );
}

const LEVEL_SIZE = 30;

const styles = StyleSheet.create({
  sheet: { flex: 1, padding: 20, paddingTop: 28, backgroundColor: colors.background, gap: 14 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  input: { minHeight: 90, fontSize: 17, color: colors.text, backgroundColor: colors.surface, borderRadius: radius.card, padding: 14, textAlignVertical: 'top' },
  label: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  levels: { flexDirection: 'row', justifyContent: 'space-between' },
  level: { width: LEVEL_SIZE, height: LEVEL_SIZE, borderRadius: LEVEL_SIZE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  levelOn: { backgroundColor: colors.accent },
  levelText: { fontSize: 13, fontWeight: '700', color: colors.text },
  error: { color: '#C0392B', fontSize: 14 },
  save: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 15, alignItems: 'center' },
  saveDisabled: { opacity: 0.5 },
  saveText: { fontSize: 17, fontWeight: '700', color: colors.text },
});
