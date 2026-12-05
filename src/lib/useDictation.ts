import {
  AudioQuality, IOSOutputFormat, RecordingOptions, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';
import { useState } from 'react';
import { transcribe } from './api';

// TrustedRouter's transcription rejects M4A ("unsupported audio format") but accepts WAV, so record 16 kHz mono PCM.
export const SPEECH_WAV: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  extension: '.wav',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 256000,
  ios: {
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.MEDIUM,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
};

export type DictationState = 'idle' | 'recording' | 'transcribing';

// Tap to start, tap again to stop: the recording is transcribed by the E2EE model and handed back as text.
export function useDictation(onText: (text: string) => void) {
  const recorder = useAudioRecorder(SPEECH_WAV);
  const recorderState = useAudioRecorderState(recorder);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state: DictationState = recorderState.isRecording ? 'recording' : transcribing ? 'transcribing' : 'idle';

  async function start() {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) return setError('Microphone access is off. Turn it on in Settings to dictate.');
    setError(null);
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function stop() {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const uri = recorder.uri;
    if (!uri) return setError('Nothing was recorded.');
    setTranscribing(true);
    const result = await transcribe(uri);
    setTranscribing(false);
    if (!result.ok) return setError(result.error);
    if (!result.data.text.trim()) return setError("Didn't catch that. Try again?");
    onText(result.data.text.trim());
  }

  function toggle() {
    if (state === 'transcribing') return;
    if (state === 'recording') return stop();
    return start();
  }

  return { state, error, toggle, level: recorderState.metering ?? null };
}
