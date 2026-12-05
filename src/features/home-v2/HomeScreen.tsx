import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogSymptomButton } from '../../components/LogSymptomButton';
import { colors, TAB_BAR_CLEARANCE } from '../../theme';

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
