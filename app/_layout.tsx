import { Stack } from 'expo-router';
import { InstrumentSerif_400Regular, useFonts } from '@expo-google-fonts/instrument-serif';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ InstrumentSerif_400Regular });
  if (!fontsLoaded) return null;
  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="log"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.55, 1], sheetGrabberVisible: true, sheetCornerRadius: 28 }}
        />
      </Stack>
      <StatusBar style="dark" />
    </>
  );
}
