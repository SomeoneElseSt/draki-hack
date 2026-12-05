import { Ionicons } from '@expo/vector-icons';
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
    <View style={styles.card}>
      <Text style={styles.title}>What do people say about this symptom?</Text>
      <Text style={styles.subtitle}>See what people online with similar symptoms said about them</Text>

      {state.kind === 'searching' ? (
        <View style={styles.searching}>
          <Heartbeat />
          <Text style={styles.searchingText}>Reading what people shared…</Text>
        </View>
      ) : null}

      {state.kind === 'done' ? (
        <View style={styles.result}>
          <CitedText text={state.result.summary} sources={state.result.sources} style={styles.summary} />
          <View style={styles.sources}>
            {state.result.sources.map((source, index) => (
              <Pressable key={source.url} onPress={() => WebBrowser.openBrowserAsync(source.url)} style={({ pressed }) => [styles.source, pressed && styles.pressed]}>
                <View style={styles.sourceNumber}>
                  <Text style={styles.sourceNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.sourceBody}>
                  <Text style={styles.sourceTitle} numberOfLines={1}>{source.title}</Text>
                  <Text style={styles.sourceSite} numberOfLines={1}>{source.site}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {state.kind === 'failed' ? <Text style={styles.error}>{state.error}</Text> : null}

      {state.kind === 'idle' || state.kind === 'failed' ? (
        <Pressable onPress={search} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Ionicons name="search" size={17} color={colors.background} />
          <Text style={styles.buttonText}>Search</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.accentSoft, borderRadius: 28, padding: 22, gap: 6 },
  title: { fontSize: 26, lineHeight: 30, fontFamily: fonts.displayBold, color: colors.text },
  subtitle: { fontSize: 14, lineHeight: 19, color: colors.textMuted },
  button: {
    marginTop: 14, height: 50, borderRadius: radius.pill, backgroundColor: colors.text,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonText: { fontSize: 16, fontWeight: '600', color: colors.background },
  pressed: { opacity: 0.7 },
  searching: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 },
  searchingText: { fontSize: 15, color: colors.textMuted },
  result: { marginTop: 12, gap: 14 },
  summary: { fontSize: 16, lineHeight: 24, color: colors.text },
  sources: { gap: 8 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.background, borderRadius: 16, padding: 10 },
  sourceNumber: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  sourceNumberText: { fontSize: 12, fontWeight: '700', color: colors.text },
  sourceBody: { flex: 1 },
  sourceTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  sourceSite: { fontSize: 12, color: colors.textMuted },
  error: { fontSize: 14, color: colors.textMuted, marginTop: 10 },
});
