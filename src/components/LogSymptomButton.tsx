import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '../theme';

const HEIGHT = 56;

// Same system material as the native tab bar: an interactive Liquid Glass pill tinted with the accent.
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
        <SymbolView name="square.and.pencil" size={22} weight="semibold" tintColor={colors.text} />
        <Text style={styles.label}>Log Symptom</Text>
      </GlassView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disc: {
    height: HEIGHT, borderRadius: HEIGHT / 2, paddingHorizontal: 20, gap: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  label: { fontSize: 17, fontWeight: '600', color: colors.text },
  fallback: { backgroundColor: colors.accent },
});
