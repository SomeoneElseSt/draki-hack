import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CommunitySource } from '../../lib/api';
import { colors } from '../../theme';

const FAVICON_PIXELS = 64;

function siteOf(source: CommunitySource): string {
  if (source.site) return source.site;
  const host = source.url.match(/^https?:\/\/([^/?#]+)/i);
  return host ? host[1] : '';
}

type Props = { source: CommunitySource; size: number; radius: number };

// Favicon for a source, falling back to a globe when there is no site or the image fails to load.
export function SourceFavicon({ source, size, radius }: Props) {
  const [failed, setFailed] = useState(false);
  const site = siteOf(source);
  const box = { width: size, height: size, borderRadius: radius };

  if (!site || failed) {
    return (
      <View style={[styles.box, box]}>
        <Ionicons name="globe-outline" size={Math.round(size * 0.8)} color={colors.textMuted} />
      </View>
    );
  }

  const uri = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=${FAVICON_PIXELS}`;
  return (
    <View style={[styles.box, box]}>
      <Image source={{ uri }} style={box} contentFit="cover" onError={() => setFailed(true)} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.background },
});
