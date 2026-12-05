import { Stack } from 'expo-router';
import { EBGaramond_500Medium, EBGaramond_700Bold, useFonts } from '@expo-google-fonts/eb-garamond';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ EBGaramond_500Medium, EBGaramond_700Bold });
  if (!fontsLoaded) return null;
  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="log"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.55, 1], sheetGrabberVisible: true, sheetCornerRadius: 28 }}
        />
        <Stack.Screen
          name="symptom/[id]"
          options={{ headerShown: true, title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', headerTintColor: '#1A1A1A', headerStyle: { backgroundColor: '#FFFFFF' }, contentStyle: { backgroundColor: '#FFFFFF' } }}
        />
        <Stack.Screen
          name="visit/[id]"
          options={{ headerShown: true, title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', headerTintColor: '#1A1A1A', headerStyle: { backgroundColor: '#FFFFFF' }, contentStyle: { backgroundColor: '#FFFFFF' } }}
        />
      </Stack>
      <StatusBar style="dark" />
    </>
  );
}
