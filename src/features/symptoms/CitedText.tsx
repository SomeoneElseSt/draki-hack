import * as WebBrowser from 'expo-web-browser';
import { Platform, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { CommunitySource } from '../../lib/api';
import { SourceFavicon } from './SourceFavicon';

// One run of adjacent markers, e.g. "[1][2] [3]", captured as a single group.
const CITATION_GROUP = /(\[\d+\](?:\s*\[\d+\])*)/g;
const MARKER = /\[(\d+)\]/g;

const FAVICON_SIZE = 14;
const FAVICON_OVERLAP = 9; // 17pt ringed favicon with 9pt overlap gives an 8pt step
const MAX_STACKED = 3;

type Props = { text: string; sources: CommunitySource[]; style: StyleProp<TextStyle> };

function sourcesOfGroup(group: string, sources: CommunitySource[]): CommunitySource[] {
  const found = [...group.matchAll(MARKER)].map((match) => sources[Number(match[1]) - 1]);
  const existing = found.filter((source): source is CommunitySource => Boolean(source));
  return existing.filter((source, index) => existing.indexOf(source) === index);
}

function CitationCapsule({ cited }: { cited: CommunitySource[] }) {
  const shown = cited.slice(0, MAX_STACKED);
  return (
    <Pressable
      onPress={() => WebBrowser.openBrowserAsync(cited[0].url)}
      hitSlop={6}
      style={({ pressed }) => [styles.capsule, pressed && styles.pressed]}
    >
      {shown.map((source, index) => (
        <View key={source.url} style={[styles.ring, index > 0 && { marginLeft: -FAVICON_OVERLAP }]}>
          <SourceFavicon source={source} size={FAVICON_SIZE} radius={FAVICON_SIZE / 2} />
        </View>
      ))}
    </Pressable>
  );
}

// Renders Perplexity-style [n] markers as one small favicon capsule per run of adjacent markers.
export function CitedText({ text, sources, style }: Props) {
  const parts = text.split(CITATION_GROUP);
  return (
    <Text style={style}>
      {parts.map((part, index) => {
        const isCitationGroup = index % 2 === 1;
        if (!isCitationGroup) return part;
        const cited = sourcesOfGroup(part, sources);
        if (cited.length === 0) return null;
        return (
          <Text key={index}>
            {' '}
            <View style={styles.inline}>
              <CitationCapsule cited={cited} />
            </View>
          </Text>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  // iOS sets an inline view's bottom edge on the baseline, so nudge it down to centre on the x-height.
  // Browsers align inline-flex differently, so centre it there instead.
  inline: Platform.select<ViewStyle>({ web: { verticalAlign: 'middle' } as ViewStyle, default: { transform: [{ translateY: 4 }] } }),
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 20,
    paddingHorizontal: 3,
    borderRadius: 10,
    backgroundColor: '#ECEAEC',
  },
  ring: { borderRadius: 9, borderWidth: 1.5, borderColor: '#FFFFFF', backgroundColor: '#FFFFFF' },
  pressed: { opacity: 0.6 },
});
