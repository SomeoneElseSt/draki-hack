import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '../../theme';

const HEART_SIZE = 22;
const RING_SIZE = 44;
// A resting heart: lub-dub, then a pause. One cycle is about 72 bpm.
const CYCLE_MS = 830;

const beat = (value: Animated.Value, toValue: number, duration: number) =>
  Animated.timing(value, { toValue, duration, easing: Easing.out(Easing.quad), useNativeDriver: true });

// Shown while the assistant is answering: a soft pink heart beating with a resting rhythm, each beat sending out a fading ring.
export function Heartbeat({ size = HEART_SIZE, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const ringSize = size * (RING_SIZE / HEART_SIZE);
  const scale = useRef(new Animated.Value(1)).current;
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const heart = Animated.loop(
      Animated.sequence([
        beat(scale, 1.22, 110),
        beat(scale, 1, 120),
        beat(scale, 1.12, 100),
        beat(scale, 1, 160),
        Animated.delay(CYCLE_MS - 490),
      ]),
    );
    const ripple = Animated.loop(
      Animated.sequence([
        Animated.timing(ring, { toValue: 1, duration: CYCLE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    heart.start();
    ripple.start();
    return () => {
      heart.stop();
      ripple.stop();
    };
  }, [scale, ring]);

  const ringStyle = {
    opacity: ring.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
    transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.4] }) }],
  };

  return (
    <View style={[styles.wrap, { width: ringSize, height: ringSize }, style]} accessibilityLabel="Thinking">
      <Animated.View style={[styles.ring, { width: ringSize, height: ringSize, borderRadius: ringSize / 2 }, ringStyle]} />
      <Animated.View style={{ transform: [{ scale }] }}>
        <Ionicons name="heart" size={size} color={colors.accentStrong} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', marginLeft: 6, marginTop: 4 },
  ring: { position: 'absolute', backgroundColor: colors.accent },
});
