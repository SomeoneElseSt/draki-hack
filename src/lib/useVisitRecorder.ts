import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { SPEECH_WAV } from './useDictation';

const LEVEL_HISTORY = 48;
const SILENCE_DB = -60;
const POLL_MS = 80;

// Metering is in dBFS (-160..0); map the useful speech range to 0..1 for the waveform bars.
function normalize(db: number | undefined): number {
  if (db === undefined) return 0;
  return Math.min(1, Math.max(0, (db - SILENCE_DB) / -SILENCE_DB));
}

// Records a whole visit as 16 kHz WAV; muting pauses the file, so muted stretches aren't in the recording at all.
export function useVisitRecorder() {
  const recorder = useAudioRecorder({ ...SPEECH_WAV, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, POLL_MS);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(() => Array(LEVEL_HISTORY).fill(0));
  const startedAt = useRef<string>(new Date().toISOString());

  useEffect(() => {
    if (!state.isRecording) return;
    setLevels((current) => [...current.slice(1), normalize(state.metering)]);
  }, [state.durationMillis, state.isRecording, state.metering]);

  async function start() {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) return setError('Microphone access is off. Turn it on in Settings to record.');
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    startedAt.current = new Date().toISOString();
    setStarted(true);
  }

  function toggleMute() {
    if (muted) recorder.record();
    if (!muted) recorder.pause();
    setMuted(!muted);
    if (!muted) setLevels((current) => [...current.slice(1), 0]);
  }

  // Returns the file and when the visit began, or null if nothing was recorded.
  async function stop(): Promise<{ uri: string; at: string } | null> {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (!recorder.uri) return null;
    return { uri: recorder.uri, at: startedAt.current };
  }

  return { start, stop, toggleMute, started, muted, error, levels, durationMillis: state.durationMillis };
}
