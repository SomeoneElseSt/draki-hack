import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { LayoutAnimation, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Possibility } from '../../lib/api';
import { colors, radius } from '../../theme';

export function PossibilityCard({ possibility }: { possibility: Possibility }) {
  const [open, setOpen] = useState(false);

  function toggle() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(!open);
  }

  return (
    <Pressable onPress={toggle} style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.label}>{possibility.label}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </View>
      <Text style={styles.why} numberOfLines={open ? undefined : 2}>{possibility.why}</Text>
      {open ? (
        <View style={styles.details}>
          <List title="What helped" items={possibility.whatHelped} />
          <List title="What made it worse" items={possibility.whatMadeWorse} />
          {possibility.whenToSeeADoctor ? <List title="When people saw a doctor" items={[possibility.whenToSeeADoctor]} /> : null}
          <View style={styles.sources}>
            {possibility.sources.map((source) => (
              <Pressable key={source.url} onPress={() => Linking.openURL(source.url)} style={styles.source}>
                <Ionicons name={source.kind === 'community' ? 'people' : 'medkit'} size={13} color={colors.text} />
                <Text style={styles.sourceText} numberOfLines={1}>{source.site.replace(/^www\./, '')}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <View style={styles.list}>
      <Text style={styles.listTitle}>{title}</Text>
      {items.map((item) => <Text key={item} style={styles.listItem}>• {item}</Text>)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: 16, gap: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  label: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
  why: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  details: { gap: 12, marginTop: 6 },
  list: { gap: 3 },
  listTitle: { fontSize: 13, fontWeight: '700', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.4 },
  listItem: { fontSize: 15, lineHeight: 21, color: colors.text },
  sources: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6, maxWidth: '100%' },
  sourceText: { fontSize: 13, fontWeight: '600', color: colors.text },
});
