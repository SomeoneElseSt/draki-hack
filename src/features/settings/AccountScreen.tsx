import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useProfile } from '../../lib/profile';
import { colors, radius } from '../../theme';

export function AccountScreen() {
  const { profile, update } = useProfile();

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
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
      <View style={styles.note}>
        <Text style={styles.noteText}>Your name and photo stay on this phone. They are never sent to the server or to any model.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 120 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginBottom: 8 },
  input: { fontSize: 18, color: colors.text, backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 14 },
  note: { marginTop: 16 },
  noteText: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
