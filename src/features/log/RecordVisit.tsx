import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassCircleButton } from '../../components/GlassCircleButton';
import { Heartbeat } from '../chat-v2/Heartbeat';
import { uploadVisit } from '../../lib/api';
import { useVisitRecorder } from '../../lib/useVisitRecorder';
import { colors } from '../../theme';

const BAR_WIDTH = 4;
const BAR_GAP = 3;
const WAVE_HEIGHT = 120;
const MIN_BAR = 4;
const START_SIZE = 96;

function clock(millis: number): string {
  const total = Math.floor(millis / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function Waveform({ levels, muted }: { levels: number[]; muted: boolean }) {
  return (
    <View style={styles.wave}>
      {levels.map((level, index) => (
        <View
          key={index}
          style={[styles.bar, { height: Math.max(MIN_BAR, level * WAVE_HEIGHT) }, muted && styles.barMuted]}
        />
      ))}
    </View>
  );
}

// Waits for a tap to start; stop uploads the visit and opens its summary.
export function RecordVisit() {
  const visit = useVisitRecorder();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    const recording = await visit.stop();
    if (!recording) return setError('Nothing was recorded.');
    setUploading(true);
    const result = await uploadVisit(recording.uri, recording.at);
    setUploading(false);
    if (!result.ok) return setError(result.error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(`/visit/${result.data.id}`);
  }

  if (uploading) {
    return (
      <View style={styles.center}>
        <Heartbeat size={56} style={styles.heartbeat} />
        <Text style={styles.status}>Transcribing and summarizing</Text>
        <Text style={styles.hint}>Long visits take a minute or two.</Text>
      </View>
    );
  }

  if (!visit.started) {
    return (
      <View style={styles.center}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start recording"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            visit.start();
          }}
        >
          <GlassView
            isInteractive
            glassEffectStyle="regular"
            tintColor={colors.accent}
            style={[styles.startDisc, !isLiquidGlassAvailable() && styles.startFallback]}
          >
            <Ionicons name="mic" size={40} color={colors.text} />
          </GlassView>
        </Pressable>
        <Text style={styles.startLabel}>Start recording</Text>
        {visit.error ? <Text style={styles.error}>{visit.error}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.center}>
        <Text style={styles.clock}>{clock(visit.durationMillis)}</Text>
        <Text style={styles.hint}>{visit.muted ? 'Muted' : 'Recording'}</Text>
        <Waveform levels={visit.levels} muted={visit.muted} />
      </View>
      {error || visit.error ? <Text style={styles.error}>{error ?? visit.error}</Text> : null}
      <View style={styles.actions}>
        <GlassCircleButton
          icon={visit.muted ? 'mic-off' : 'mic'}
          accessibilityLabel={visit.muted ? 'Unmute' : 'Mute'}
          onPress={visit.toggleMute}
        />
        <GlassCircleButton icon="stop" accessibilityLabel="Stop recording" onPress={finish} tint={colors.accent} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12 },
  heartbeat: { margin: 0, marginBottom: 16 },
  startDisc: { width: START_SIZE, height: START_SIZE, borderRadius: START_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  startFallback: { backgroundColor: colors.accent },
  startLabel: { fontSize: 17, fontWeight: '600', color: colors.text, marginTop: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  clock: { fontSize: 48, fontWeight: '300', color: colors.text, fontVariant: ['tabular-nums'] },
  hint: { fontSize: 15, color: colors.textMuted },
  status: { fontSize: 17, fontWeight: '600', color: colors.text },
  wave: { height: WAVE_HEIGHT, alignSelf: 'stretch', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: BAR_GAP, marginTop: 24 },
  bar: { width: BAR_WIDTH, borderRadius: BAR_WIDTH / 2, backgroundColor: colors.accentStrong },
  barMuted: { backgroundColor: colors.border },
  error: { color: '#C0392B', fontSize: 14, textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
