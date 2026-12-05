import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TAB_ICONS: Record<string, { idle: IconName; active: IconName }> = {
  index: { idle: 'home-outline', active: 'home' },
  chat: { idle: 'chatbubble-ellipses-outline', active: 'chatbubble-ellipses' },
  symptoms: { idle: 'pulse-outline', active: 'pulse' },
  settings: { idle: 'settings-outline', active: 'settings' },
};

// Real iOS 26 Liquid Glass when the runtime supports it, frosted blur otherwise.
function GlassSurface({ children }: { children: ReactNode }) {
  if (isLiquidGlassAvailable()) {
    return (
      <GlassView style={styles.surface} glassEffectStyle="regular" colorScheme="light" isInteractive>
        {children}
      </GlassView>
    );
  }
  return (
    <BlurView style={[styles.surface, styles.blurFallback]} intensity={60} tint="systemChromeMaterialLight">
      {children}
    </BlurView>
  );
}

export function GlassTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.shadow}>
        <GlassSurface>
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const label = descriptors[route.key].options.title ?? route.name;
            const icons = TAB_ICONS[route.name];

            const onPress = () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (focused || event.defaultPrevented) return;
              Haptics.selectionAsync();
              navigateToTab(route.key);
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                style={[styles.item, focused && styles.itemActive]}
              >
                {icons && <Ionicons name={focused ? icons.active : icons.idle} size={24} color={colors.text} />}
                <Text style={[styles.label, focused && styles.labelActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </GlassSurface>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  shadow: {
    borderRadius: radius.pill,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  surface: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    padding: 6,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  blurFallback: { backgroundColor: 'rgba(255,255,255,0.75)' },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: radius.pill,
    gap: 4,
  },
  itemActive: { backgroundColor: colors.accent },
  label: { fontSize: 12, fontWeight: '600', color: colors.text },
  labelActive: { fontWeight: '700' },
});
