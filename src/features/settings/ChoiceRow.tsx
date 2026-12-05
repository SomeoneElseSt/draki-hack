import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, fonts } from '../../theme';

type Props<T extends string> = {
  question: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function ChoiceRow<T extends string>({ question, options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row}>
      <Text style={styles.question}>{question}</Text>
      <View style={styles.choices}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                Haptics.selectionAsync();
                onChange(option.value);
              }}
              style={[styles.choice, on && styles.choiceOn]}
            >
              <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10 },
  question: { fontSize: 20, fontFamily: fonts.display, color: colors.text },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface },
  choiceOn: { backgroundColor: colors.accent },
  choiceText: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  choiceTextOn: { color: colors.text },
});
