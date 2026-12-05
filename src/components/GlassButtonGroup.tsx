import { Ionicons } from '@expo/vector-icons';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

const HEIGHT = 44;

type GroupButton = {
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel: string;
  onPress: () => void;
};

// Several toolbar actions sharing one Liquid Glass capsule, as in Apple's own apps.
export function GlassButtonGroup({ buttons }: { buttons: GroupButton[] }) {
  const glass = isLiquidGlassAvailable();
  return (
    <GlassView isInteractive glassEffectStyle="regular" colorScheme="light" style={[styles.capsule, !glass && styles.fallback]}>
      {buttons.map((button, index) => (
        <View key={button.accessibilityLabel} style={styles.slot}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={button.accessibilityLabel}
            hitSlop={6}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={() => {
              Haptics.selectionAsync();
              button.onPress();
            }}
          >
            <Ionicons name={button.icon} size={21} color={colors.text} />
          </Pressable>
        </View>
      ))}
    </GlassView>
  );
}

const styles = StyleSheet.create({
  capsule: { height: HEIGHT, borderRadius: HEIGHT / 2, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, overflow: 'hidden' },
  fallback: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  slot: { flexDirection: 'row', alignItems: 'center' },
  divider: { width: StyleSheet.hairlineWidth, height: 20, backgroundColor: colors.border },
  button: { width: 44, height: HEIGHT, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
});
