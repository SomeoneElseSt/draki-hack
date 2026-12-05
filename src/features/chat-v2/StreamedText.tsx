import { useEffect, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { colors } from '../../theme';

const WORD_MS = 34;
// The newest words come in faint and settle to full ink, like handwriting drying.
const TRAIL_COLORS = ['#D9C9D9', '#BFAEBF', '#9A8E9B', '#6E6A70'];

type Props = { text: string; style: StyleProp<TextStyle>; onDone: () => void };

// /chat returns the whole reply at once; revealing it word by word reads like it is being written.
export function StreamedText({ text, style, onDone }: Props) {
  const words = text.split(/(?<=\s)/);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (shown >= words.length) {
      onDone();
      return;
    }
    const timer = setTimeout(() => setShown((count) => count + 1), WORD_MS);
    return () => clearTimeout(timer);
  }, [shown, words.length, onDone]);

  const settled = Math.max(0, shown - TRAIL_COLORS.length);
  const trail = words.slice(settled, shown);
  return (
    <Text style={style}>
      {words.slice(0, settled).join('')}
      {trail.map((word, index) => (
        <Text key={settled + index} style={{ color: TRAIL_COLORS[trail.length - 1 - index] ?? colors.text }}>
          {word}
        </Text>
      ))}
    </Text>
  );
}
