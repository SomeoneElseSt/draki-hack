import { Ionicons } from '@expo/vector-icons';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';

const SIZE = 56;

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel: string;
  onPress: () => void;
  tint?: string;
  iconColor?: string;
};

// A Liquid Glass disc, the same material as the tab bar; falls back to a soft fill where glass isn't available.
export function GlassCircleButton({ icon, accessibilityLabel, onPress, tint, iconColor = colors.text }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
    >
      <GlassView
        isInteractive
        glassEffectStyle="regular"
        tintColor={tint}
        style={[styles.disc, !isLiquidGlassAvailable() && { backgroundColor: tint ?? colors.surface }]}
      >
        <Ionicons name={icon} size={24} color={iconColor} />
      </GlassView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disc: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
});
