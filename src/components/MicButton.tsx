import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { DictationState } from '../lib/useDictation';
import { colors } from '../theme';

const SIZE = 48;

export function MicButton({ state, onPress }: { state: DictationState; onPress: () => void }) {
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (state !== 'recording') return ring.setValue(0);
    const loop = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [state, ring]);

  return (
    <Pressable
      accessibilityLabel={state === 'recording' ? 'Stop dictating' : 'Dictate'}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      hitSlop={8}
    >
      <View style={styles.wrapper}>
        <Animated.View
          style={[
            styles.ring,
            {
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }],
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [state === 'recording' ? 0.6 : 0, 0] }),
            },
          ]}
        />
        <View style={[styles.button, state === 'recording' && styles.buttonRecording]}>
          {state === 'transcribing' ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Ionicons name={state === 'recording' ? 'stop' : 'mic'} size={22} color={colors.text} />
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: colors.accent },
  button: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  buttonRecording: { backgroundColor: colors.accent },
});
