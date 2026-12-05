import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogSymptomButton } from '../../components/LogSymptomButton';
import { colors } from '../../theme';

// Measured on device: 22 sits the button ~10pt above the floating tab bar.
const TAB_BAR_CLEARANCE = 22;

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <View style={[styles.fab, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]}>
        <LogSymptomButton onPress={() => router.push('/log')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fab: { position: 'absolute', right: 20 },
});
