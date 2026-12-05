import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme';

const SIZE = 64;
const ICON_SCALE = 1.25;
// Pen glyph on a 24x24 grid (Lucide "pen-line", ISC licence), drawn as a cut-out.
const PEN_BODY = 'M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z';
const PEN_LINE = 'M12 20h9';

type Props = { onPress: () => void };

// A filled pink disc with the pen punched out of it, so whatever is behind shows through the icon.
export function LogSymptomButton({ onPress }: Props) {
  const iconOffset = (SIZE - 24 * ICON_SCALE) / 2;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Log symptom"
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [styles.shadow, pressed && styles.pressed]}
    >
      <View style={styles.disc}>
        <Svg width={SIZE} height={SIZE}>
          <Defs>
            <Mask id="penCutout" x="0" y="0" width={SIZE} height={SIZE} maskUnits="userSpaceOnUse">
              <Rect width={SIZE} height={SIZE} fill="#fff" />
              <Path
                d={`${PEN_BODY} ${PEN_LINE}`}
                transform={`translate(${iconOffset} ${iconOffset}) scale(${ICON_SCALE})`}
                stroke="#000"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Mask>
            {/* Light from above, like the rim highlight on Liquid Glass. */}
            <LinearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#fff" stopOpacity={0.55} />
              <Stop offset="0.5" stopColor="#fff" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2} fill={colors.accent} mask="url(#penCutout)" />
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 1} fill="url(#sheen)" mask="url(#penCutout)" />
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 0.75} stroke="#fff" strokeOpacity={0.7} strokeWidth={1.5} fill="none" />
        </Svg>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: SIZE / 2,
    shadowColor: colors.accentStrong,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  disc: { width: SIZE, height: SIZE },
  pressed: { transform: [{ scale: 0.94 }] },
});
