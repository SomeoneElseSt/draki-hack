import { Text } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { colors } from '../../src/theme';

export default function HomeScreen() {
  return (
    <Screen title="Home">
      <Text style={{ color: colors.textMuted, fontSize: 16 }}>Recent symptoms and what people with similar symptoms reported.</Text>
    </Screen>
  );
}
