import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';

// Sized to read as part of the native tab bar it sits above.
const SIZE = 65;

// Same system material as the native tab bar: an interactive Liquid Glass disc tinted with the accent.
export function LogSymptomButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Log symptom"
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
    >
      <GlassView
        isInteractive
        glassEffectStyle="regular"
        tintColor={colors.accent}
        style={[styles.disc, !isLiquidGlassAvailable() && styles.fallback]}
      >
        <SymbolView name="square.and.pencil" size={27} weight="semibold" tintColor={colors.text} />
      </GlassView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disc: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  fallback: { backgroundColor: colors.accent },
});
