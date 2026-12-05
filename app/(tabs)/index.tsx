import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogSymptomButton } from '../../src/components/LogSymptomButton';
import { Screen } from '../../src/components/Screen';
import { colors } from '../../src/theme';

// Clears the floating native tab bar.
const TAB_BAR_HEIGHT = 64;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.container}>
      <Screen title="Home">
        <Text style={{ color: colors.textMuted, fontSize: 16 }}>Recent symptoms and what people with similar symptoms reported.</Text>
      </Screen>
      <View style={[styles.fab, { bottom: insets.bottom + TAB_BAR_HEIGHT }]}>
        <LogSymptomButton onPress={() => router.push('/log')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fab: { position: 'absolute', right: 20 },
});
