import { Ionicons } from '@expo/vector-icons';
import { Href, Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useProfile } from '../../lib/profile';
import { colors } from '../../theme';
import { Avatar } from './Avatar';

const ROWS: { label: string; href: Href }[] = [
  { label: 'Account', href: '/settings/account' },
  { label: 'Export my data', href: '/settings/export' },
  { label: 'Privacy', href: '/settings/privacy' },
];

export function SettingsHome() {
  const { profile, update } = useProfile();

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.profile}>
        <Avatar name={profile.name} photoUri={profile.photoUri} onPhoto={(photoUri) => update({ photoUri })} />
        <Text style={[styles.name, !profile.name && styles.namePlaceholder]}>{profile.name || 'Add your name'}</Text>
      </View>

      <View>
        {ROWS.map((row, index) => (
          <Link key={row.label} href={row.href} asChild>
            <Pressable style={({ pressed }) => [styles.row, index < ROWS.length - 1 && styles.rowDivider, pressed && styles.rowPressed]}>
              <Text style={styles.rowLabel}>{row.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          </Link>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120 },
  profile: { alignItems: 'center', gap: 16, paddingTop: 24, paddingBottom: 48 },
  name: { fontSize: 30, fontFamily: 'Georgia', color: colors.text },
  namePlaceholder: { color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20, marginHorizontal: 20 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  rowPressed: { opacity: 0.5 },
  rowLabel: { fontSize: 19, color: colors.text },
});
