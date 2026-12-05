import { Ionicons } from '@expo/vector-icons';
import { Href, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useProfile } from '../../lib/profile';
import { colors, fonts } from '../../theme';
import { Avatar } from './Avatar';

const USER_NAME = 'Stiven';

const ROWS: { label: string; href: Href }[] = [
  { label: 'Account', href: '/settings/account' },
  { label: 'Sync with Apple Health', href: '/settings/apple-health' },
  { label: 'Export my data', href: '/settings/export' },
  { label: 'Privacy', href: '/settings/privacy' },
];

export function SettingsHome() {
  const { profile, update } = useProfile();

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.profile}>
        <Avatar name={USER_NAME} photoUri={profile.photoUri} onPhoto={(photoUri) => update({ photoUri })} />
        <Text style={styles.name}>{USER_NAME}</Text>
      </View>

      <View>
        {ROWS.map((row, index) => (
          <Pressable
            key={row.label}
            onPress={() => router.push(row.href)}
            style={({ pressed }) => [styles.row, index < ROWS.length - 1 && styles.rowDivider, pressed && styles.rowPressed]}
          >
            <Text style={styles.rowLabel}>{row.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120 },
  profile: { alignItems: 'center', gap: 16, paddingTop: 24, paddingBottom: 48 },
  name: { fontSize: 36, fontFamily: fonts.display, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20, marginHorizontal: 20 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  rowPressed: { opacity: 0.5 },
  rowLabel: { fontSize: 22, fontFamily: fonts.display, color: colors.text },
});
