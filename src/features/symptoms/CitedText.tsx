import * as WebBrowser from 'expo-web-browser';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { CommunitySource } from '../../lib/api';
import { colors } from '../../theme';

const CITATION = /\[(\d+)\]/g;

type Props = { text: string; sources: CommunitySource[]; style: StyleProp<TextStyle> };

// Renders Perplexity-style [n] markers as small tappable chips that open the cited page.
export function CitedText({ text, sources, style }: Props) {
  const parts = text.split(CITATION);
  return (
    <Text style={style}>
      {parts.map((part, index) => {
        const isNumber = index % 2 === 1;
        if (!isNumber) return part;
        const source = sources[Number(part) - 1];
        if (!source) return null;
        return (
          <Text key={index} style={styles.citation} onPress={() => WebBrowser.openBrowserAsync(source.url)}>
            {` ${part} `}
          </Text>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  citation: { fontSize: 11, fontWeight: '700', color: colors.text, backgroundColor: colors.accent, borderRadius: 6 },
});
