import { Text } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { colors } from '../../src/theme';

export default function ChatScreen() {
  return (
    <Screen title="Chat">
      <Text style={{ color: colors.textMuted, fontSize: 16 }}>Log a symptom by typing or by voice.</Text>
    </Screen>
  );
}
