import { Text } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { colors } from '../../src/theme';

export default function SymptomsScreen() {
  return (
    <Screen title="Symptoms">
      <Text style={{ color: colors.textMuted, fontSize: 16 }}>Your symptom history.</Text>
    </Screen>
  );
}
