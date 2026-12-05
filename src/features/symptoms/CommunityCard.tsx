import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CommunitySummary, cachedCommunitySummary, searchCommunity } from '../../lib/api';
import { colors, fonts, radius } from '../../theme';
import { Heartbeat } from '../chat-v2/Heartbeat';
import { CitedText } from './CitedText';

type State = { kind: 'idle' } | { kind: 'searching' } | { kind: 'done'; result: CommunitySummary } | { kind: 'failed'; error: string };

export function CommunityCard({ symptomId }: { symptomId: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' });

  useEffect(() => {
    cachedCommunitySummary(symptomId).then((result) => {
      if (!result.ok) return;
      setState({ kind: 'done', result: result.data });
    });
  }, [symptomId]);

  async function search() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setState({ kind: 'searching' });
    const result = await searchCommunity(symptomId);
    setState(result.ok ? { kind: 'done', result: result.data } : { kind: 'failed', error: result.error });
  }

  return (
    <View style={styles.section}>
      <Text style={styles.title}>What do people say about this symptom?</Text>
      <View style={styles.group}>
        {state.kind === 'done' ? (
          <CitedText text={state.result.summary} sources={state.result.sources} style={styles.summary} />
        ) : (
          <Text style={styles.subtitle}>Posts from people with similar symptoms, summarized.</Text>
        )}
        {state.kind === 'searching' ? (
          <View style={styles.searching}>
            <Heartbeat />
            <Text style={styles.subtitle}>Searching</Text>
          </View>
        ) : null}
        {state.kind === 'failed' ? <Text style={styles.error}>{state.error}</Text> : null}
        {state.kind === 'idle' || state.kind === 'failed' ? (
          <Pressable onPress={search} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonText}>Search</Text>
          </Pressable>
        ) : null}
      </View>

      {state.kind === 'done' ? (
        <View style={styles.sources}>
          {state.result.sources.map((source, index) => (
            <Pressable
              key={source.url}
              onPress={() => WebBrowser.openBrowserAsync(source.url)}
              style={({ pressed }) => [styles.source, index > 0 && styles.sourceDivider, pressed && styles.pressed]}
            >
              <Text style={styles.sourceNumber}>{index + 1}</Text>
              <View style={styles.sourceBody}>
                <Text style={styles.sourceTitle} numberOfLines={1}>{source.title}</Text>
                <Text style={styles.sourceSite} numberOfLines={1}>{source.site}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// iOS grouped style: a title, then content in inset rounded groups, spaced on an 8pt rhythm.
const styles = StyleSheet.create({
  section: { gap: 8 },
  title: { fontSize: 20, lineHeight: 25, fontWeight: '700', color: colors.text },
  group: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 16 },
  subtitle: { fontSize: 15, lineHeight: 20, color: colors.textMuted },
  summary: { fontSize: 17, lineHeight: 24, color: colors.text },
  searching: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  error: { fontSize: 15, color: colors.textMuted },
  button: { alignSelf: 'flex-start', paddingHorizontal: 20, height: 36, borderRadius: radius.pill, backgroundColor: colors.text, justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '600', color: colors.background },
  pressed: { opacity: 0.6 },
  sources: { backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 16, marginTop: 8 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  sourceDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  sourceNumber: { width: 16, fontSize: 15, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  sourceBody: { flex: 1, gap: 2 },
  sourceTitle: { fontSize: 15, color: colors.text },
  sourceSite: { fontSize: 13, color: colors.textMuted },
});
