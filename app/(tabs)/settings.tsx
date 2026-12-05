import { Text } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { colors } from '../../src/theme';

export default function SettingsScreen() {
  return (
    <Screen title="Settings">
      <Text style={{ color: colors.textMuted, fontSize: 16 }}>Data export and preferences.</Text>
    </Screen>
  );
}
