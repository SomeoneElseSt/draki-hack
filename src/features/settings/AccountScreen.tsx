import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useProfile } from '../../lib/profile';
import { colors, radius, fonts } from '../../theme';

export function AccountScreen() {
  const { profile, update } = useProfile();

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <Text style={styles.pageTitle}>Account</Text>
      <Text style={styles.label}>Name</Text>
      <TextInput
        style={styles.input}
        value={profile.name}
        onChangeText={(name) => update({ name })}
        placeholder="Your name"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
        returnKeyType="done"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 38, lineHeight: 44, fontFamily: fonts.displayBold, color: colors.text, marginBottom: 16 },
  content: { padding: 20, paddingBottom: 120 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginBottom: 8 },
  input: { fontSize: 18, color: colors.text, backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 14 },
});
