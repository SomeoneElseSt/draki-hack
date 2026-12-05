import { useEffect, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';

const WORD_MS = 28;

type Props = { text: string; style: StyleProp<TextStyle>; onDone: () => void };

// /chat returns the whole reply at once; revealing it word by word reads like it is being written.
export function StreamedText({ text, style, onDone }: Props) {
  const words = text.split(/(\s+)/);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (shown >= words.length) {
      onDone();
      return;
    }
    const timer = setTimeout(() => setShown((count) => count + 2), WORD_MS);
    return () => clearTimeout(timer);
  }, [shown, words.length, onDone]);

  return <Text style={style}>{words.slice(0, shown).join('')}</Text>;
}
