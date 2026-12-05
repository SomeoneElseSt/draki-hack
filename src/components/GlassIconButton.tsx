import { Ionicons } from '@expo/vector-icons';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';

const SIZE = 44;

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
};

// Circular Liquid Glass button, like the toolbar buttons in Apple's own apps.
export function GlassIconButton({ icon, onPress, accessibilityLabel }: Props) {
  const glass = isLiquidGlassAvailable();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
    >
      <GlassView isInteractive glassEffectStyle="regular" colorScheme="light" style={[styles.button, !glass && styles.fallback]}>
        <Ionicons name={icon} size={22} color={colors.text} />
      </GlassView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fallback: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
