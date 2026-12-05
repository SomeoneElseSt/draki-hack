import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MicButton } from '../../components/MicButton';
import { sendChat, symptomTitle } from '../../lib/api';
import { GlassButtonGroup } from '../../components/GlassButtonGroup';
import { useDictation } from '../../lib/useDictation';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';
import { colors, radius, TAB_BAR_CLEARANCE, fonts } from '../../theme';
import { ThreadsDrawer } from './ThreadsDrawer';
import { Thread, Turn, newThreadId, useThreads } from './threads';
import { Heartbeat } from './Heartbeat';
import { StreamedText } from './StreamedText';
import { timeLabel } from '../../lib/dates';

// Space between the composer and the top of the keyboard.
const KEYBOARD_GAP = 8;
const GLASS = isLiquidGlassAvailable();

export function ChatScreen() {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  // KeyboardAvoidingView double-counted the tab bar clearance; place the composer explicitly instead.
  const composerBottom = keyboardHeight > 0 ? keyboardHeight + KEYBOARD_GAP : insets.bottom + TAB_BAR_CLEARANCE;
  const listRef = useRef<FlatList<Turn>>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [threadId, setThreadId] = useState(newThreadId);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const finishStreaming = useCallback(() => setStreamingId(null), []);
  const { threads, saveThread } = useThreads();

  useEffect(() => {
    saveThread(threadId, turns);
  }, [threadId, turns, saveThread]);

  // A reply still in flight would land in whichever thread is open, so switching waits for it.
  function openThread(id: string, threadTurns: Turn[]) {
    if (thinking) return;
    setThreadId(id);
    setTurns(threadTurns);
    setDraft('');
    setDrawerOpen(false);
  }

  const startNewChat = () => openThread(newThreadId(), []);
  const selectThread = (thread: Thread) => openThread(thread.id, thread.turns);
  const dictation = useDictation((spoken) => setDraft((current) => (current ? `${current} ${spoken}` : spoken)));

  async function send(text?: string) {
    const content = (text ?? draft).trim();
    if (!content || thinking) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const userTurn: Turn = { id: `u${Date.now()}`, role: 'user', content, at: new Date().toISOString() };
    const thread = [...turns, userTurn];
    setTurns(thread);
    setDraft('');
    setThinking(true);

    const result = await sendChat(thread.filter((turn) => !turn.failed).map(({ role, content: text }) => ({ role, content: text })));
    setThinking(false);
    const at = new Date().toISOString();
    const reply: Turn = result.ok
      ? { id: `a${Date.now()}`, role: 'assistant', content: result.data.reply, logged: result.data.logged, at }
      : { id: `a${Date.now()}`, role: 'assistant', content: result.error, failed: true, at };
    if (result.ok) setStreamingId(reply.id);
    setTurns((current) => [...current, reply]);
  }

  const canSend = draft.trim().length > 0 && !thinking && dictation.state === 'idle';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Chat</Text>
        <GlassButtonGroup
          buttons={[
            { icon: 'albums-outline', accessibilityLabel: 'Chats', onPress: () => setDrawerOpen(true) },
            { icon: 'create-outline', accessibilityLabel: 'New chat', onPress: startNewChat },
          ]}
        />
      </View>
      <View style={styles.flex}>
        <FlatList
          ref={listRef}
          data={turns}
          keyExtractor={(turn) => turn.id}
          renderItem={({ item }) => <Bubble turn={item} streaming={item.id === streamingId} onStreamed={finishStreaming} />}
          contentContainerStyle={styles.thread}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          keyboardDismissMode="interactive"
          ListEmptyComponent={
            <View style={styles.empty}>
              <Image source={require('../../../assets/illustrations/chat-empty.png')} style={styles.illustration} contentFit="contain" />
              <View style={styles.examples}>
                {EXAMPLE_PROMPTS.map((prompt) => (
                  <Pressable key={prompt} onPress={() => send(prompt)} style={({ pressed }) => [styles.example, pressed && styles.examplePressed]}>
                    <Text style={styles.exampleText}>{prompt}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          ListFooterComponent={thinking ? <Heartbeat /> : undefined}
        />
        <GlassView glassEffectStyle="regular" isInteractive style={[styles.composer, !GLASS && styles.composerFallback, { marginBottom: composerBottom }]}>
          <MicButton state={dictation.state} onPress={dictation.toggle} />
          <TextInput
            style={styles.input}
            placeholder={dictation.state === 'recording' ? 'Listening…' : 'Message'}
            placeholderTextColor={colors.textMuted}
            value={draft}
            onChangeText={setDraft}
            multiline
          />
          <Pressable accessibilityLabel="Send" disabled={!canSend} onPress={() => send()} style={[styles.send, !canSend && styles.sendDisabled]}>
            <Ionicons name="arrow-up" size={20} color={colors.background} />
          </Pressable>
        </GlassView>
        {dictation.error ? <Text style={styles.error}>{dictation.error}</Text> : null}
      </View>
      <ThreadsDrawer
        visible={drawerOpen}
        threads={threads}
        activeId={threadId}
        onSelect={selectThread}
        onNewChat={startNewChat}
        onClose={() => setDrawerOpen(false)}
      />
    </SafeAreaView>
  );
}

// Shown for now; only copy is wired up.
const PLACEHOLDER_ACTIONS: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: 'thumbs-up-outline', label: 'Good reply' },
  { icon: 'thumbs-down-outline', label: 'Bad reply' },
  { icon: 'volume-medium-outline', label: 'Read aloud' },
  { icon: 'share-outline', label: 'Share' },
  { icon: 'ellipsis-horizontal', label: 'More' },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Pressable
      accessibilityLabel="Copy"
      hitSlop={10}
      onPress={async () => {
        await Clipboard.setStringAsync(text);
        Haptics.selectionAsync();
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={17} color={colors.textMuted} />
    </Pressable>
  );
}

function Bubble({ turn, streaming, onStreamed }: { turn: Turn; streaming: boolean; onStreamed: () => void }) {
  if (turn.role === 'user') {
    return (
      <View style={styles.userBubble}>
        <Text style={styles.userText}>{turn.content}</Text>
      </View>
    );
  }
  return (
    <View style={styles.assistant}>
      {turn.logged ? (
        <View style={styles.loggedChip}>
          <Ionicons name="checkmark-circle" size={15} color={colors.text} />
          <Text style={styles.loggedText}>Logged {symptomTitle(turn.logged).toLowerCase()}</Text>
        </View>
      ) : null}
      {streaming ? (
        <StreamedText text={turn.content} style={styles.assistantText} onDone={onStreamed} />
      ) : (
        <Text style={[styles.assistantText, turn.failed && styles.failedText]}>{turn.content}</Text>
      )}
      {!streaming && !turn.failed ? (
        <View style={styles.actions}>
          <CopyButton text={turn.content} />
          {PLACEHOLDER_ACTIONS.map(({ icon, label }) => (
            <Pressable key={label} accessibilityLabel={label} hitSlop={10} onPress={() => Haptics.selectionAsync()}>
              <Ionicons name={icon} size={17} color={colors.textMuted} />
            </Pressable>
          ))}
          {turn.at ? <Text style={styles.time}>{timeLabel(turn.at)}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const SEND_SIZE = 36;

const EXAMPLE_PROMPTS = [
  'How has my cough changed this week?',
  'Summarize my symptoms for my doctor',
  'What tends to make my headaches worse?',
  'Knee hurts 6/10 after running',
];

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 20, marginTop: 12, marginBottom: 4 },
  title: { fontSize: 40, fontFamily: fonts.display, color: colors.text, paddingHorizontal: 20 },
  thread: { padding: 16, gap: 14, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  illustration: { width: 200, height: 200 },
  examples: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8, paddingHorizontal: 8 },
  example: { backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  examplePressed: { backgroundColor: colors.accent },
  exampleText: { fontSize: 14, fontWeight: '500', color: colors.text },
  userBubble: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.accent, borderRadius: 22, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 10 },
  userText: { fontSize: 16, lineHeight: 22, color: colors.text },
  assistant: { alignSelf: 'flex-start', maxWidth: '92%', gap: 6 },
  assistantText: { fontSize: 16, lineHeight: 23, color: colors.text },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 4 },
  time: { fontSize: 12, color: colors.textMuted, marginLeft: 'auto', fontVariant: ['tabular-nums'] },
  failedText: { color: '#C0392B' },
  loggedChip: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  loggedText: { fontSize: 13, fontWeight: '600', color: colors.text },
  composer: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginHorizontal: 12, padding: 6,
    borderRadius: 30, overflow: 'hidden',
  },
  composerFallback: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  // 48pt tall like the mic. iOS multiline inputs draw text ~2pt low, so the top padding is trimmed to compensate.
  input: { flex: 1, fontSize: 16, lineHeight: 20, color: colors.text, maxHeight: 120, paddingTop: 12, paddingBottom: 16 },
  send: { width: SEND_SIZE, height: SEND_SIZE, borderRadius: SEND_SIZE / 2, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center', margin: 6 },
  sendDisabled: { opacity: 0.2 },
  error: { color: '#C0392B', fontSize: 13, textAlign: 'center', marginBottom: 6 },
});
