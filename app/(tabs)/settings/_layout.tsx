import { Stack } from 'expo-router';
import { colors, fonts } from '../../../src/theme';

export default function SettingsLayout() {
  // Sub-pages keep only the back button; each page shows its own serif title (custom fonts in native large titles rendered blank).
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 22 },
        contentStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Settings' }} />
      <Stack.Screen name="account" options={{ title: '' }} />
      <Stack.Screen name="export" options={{ title: '' }} />
      <Stack.Screen name="privacy" options={{ title: '' }} />
      <Stack.Screen name="apple-health" options={{ title: '' }} />
    </Stack>
  );
}
