import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

const PULSE_MS = 1400;

// Soft pink orb with breathing rings: the "working on it" state.
export function PulseOrb({ size = 88 }: { size?: number }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: PULSE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const ring = (delay: number) => ({
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9 + delay] }) }],
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5 - delay, 0] }),
  });

  return (
    <View style={{ width: size * 2, height: size * 2, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, ring(0)]} />
      <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, ring(0.2)]} />
      <View style={[styles.core, { width: size, height: size, borderRadius: size / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', backgroundColor: colors.accent },
  core: { backgroundColor: colors.accent, shadowColor: colors.accentStrong, shadowOpacity: 0.5, shadowRadius: 24 },
});
