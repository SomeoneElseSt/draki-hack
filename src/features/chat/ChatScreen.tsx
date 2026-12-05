import { Ionicons } from '@expo/vector-icons';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addSymptom, makeId, useSymptoms } from '../../store/symptoms';
import { colors, radius } from '../../theme';
import { SymptomEntry, SymptomSource } from '../../types/symptom';
import { isRelayConfigured, sendChat, transcribeAudio } from './relay';

type Message = { id: string; role: 'user' | 'assistant'; text: string };

const GREETING: Message = {
  id: 'greeting',
  role: 'assistant',
  text: 'Hi, I am Heally. Tell me how you feel, by text or with the mic, and I will log it for you.',
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

// Genuine local fallback when the relay is not reachable: log the text and
// surface any severity the user actually said. No invented fields.
export function localSummary(text: string): string {
  const digit = text.match(/\b(10|[1-9])\b/);
  const word = text.toLowerCase().match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  const severity = digit ? Number(digit[1]) : word ? NUMBER_WORDS[word[1]] : undefined;
  const logged = `Logged: "${text.trim()}"`;
  return severity ? `${logged} (severity ${severity}/10).` : `${logged}.`;
}

export function ChatScreen() {
  const insets = useSafeAreaInsets();
  const symptoms = useSymptoms();
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const recording = recorderState.isRecording;

  useEffect(() => {
    setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  }, []);

  const push = useCallback((message: Message) => {
    setMessages((prev) => [...prev, message]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }, []);

  const logAndReply = useCallback(
    async (text: string, source: SymptomSource) => {
      const entry: SymptomEntry = { id: makeId(), text, source, createdAt: new Date().toISOString() };
      await addSymptom(entry);
      if (!isRelayConfigured) {
        push({ id: makeId(), role: 'assistant', text: localSummary(text) });
        return;
      }
      setBusy(true);
      try {
        const history = messages.map((m) => ({ role: m.role, content: m.text }));
        const result = await sendChat([...history, { role: 'user', content: text }], symptoms.map((s) => s.text));
        push({ id: makeId(), role: 'assistant', text: result.reply });
      } catch (error) {
        push({ id: makeId(), role: 'assistant', text: `Could not reach the relay, so I only logged it locally. ${String(error)}` });
      } finally {
        setBusy(false);
      }
    },
    [messages, push, symptoms],
  );

  const sendText = useCallback(() => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    Haptics.selectionAsync();
    push({ id: makeId(), role: 'user', text });
    logAndReply(text, 'chat');
  }, [draft, logAndReply, push]);

  const toggleRecording = useCallback(async () => {
    if (recording) {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) return;
      if (!isRelayConfigured) {
        push({ id: makeId(), role: 'assistant', text: 'Voice needs the relay for transcription, and EXPO_PUBLIC_RELAY_URL is not set.' });
        return;
      }
      setBusy(true);
      try {
        const { text } = await transcribeAudio(uri);
        push({ id: makeId(), role: 'user', text });
        await logAndReply(text, 'voice');
      } catch (error) {
        push({ id: makeId(), role: 'assistant', text: `Transcription failed: ${String(error)}` });
      } finally {
        setBusy(false);
      }
      return;
    }
    const permission = await AudioModule.requestRecordingPermissionsAsync();
    if (!permission.granted) {
      push({ id: makeId(), role: 'assistant', text: 'Microphone permission is required to log by voice.' });
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await recorder.prepareToRecordAsync();
    recorder.record();
  }, [logAndReply, push, recorder, recording]);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.bottom}
    >
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
            <Text style={[styles.bubbleText, item.role === 'user' && styles.userText]}>{item.text}</Text>
          </View>
        )}
      />
      {!isRelayConfigured && (
        <Text style={styles.hint}>Relay not configured: replies are local-only.</Text>
      )}
      <View style={[styles.inputRow, { marginBottom: 110 }]}>
        <TextInput
          style={styles.input}
          placeholder={recording ? 'Listening...' : 'How do you feel?'}
          placeholderTextColor={colors.textMuted}
          value={draft}
          onChangeText={setDraft}
          editable={!recording}
          multiline
          onSubmitEditing={sendText}
        />
        {busy ? (
          <ActivityIndicator color={colors.accent} style={styles.micButton} />
        ) : (
          <Pressable onPress={toggleRecording} style={[styles.micButton, recording && styles.micActive]}>
            <Ionicons name={recording ? 'stop' : 'mic'} size={22} color={colors.text} />
          </Pressable>
        )}
        <Pressable onPress={sendText} style={[styles.sendButton, !draft.trim() && styles.sendDisabled]}>
          <Ionicons name="arrow-up" size={20} color={colors.text} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  list: { paddingHorizontal: 20, paddingTop: 70, paddingBottom: 12, gap: 10 },
  bubble: { maxWidth: '85%', paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.card },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: colors.surface },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.accent },
  bubbleText: { fontSize: 16, lineHeight: 22, color: colors.text },
  userText: { fontWeight: '600' },
  hint: { textAlign: 'center', color: colors.textMuted, fontSize: 12, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  micButton: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micActive: { backgroundColor: colors.accent },
  sendButton: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.5 },
});
