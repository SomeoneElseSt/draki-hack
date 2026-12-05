import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../theme';

const SIZE = 96;
const BADGE = 28;

type Props = { name: string; photoUri: string | null; onPhoto: (uri: string) => void };

export function Avatar({ name, photoUri, onPhoto }: Props) {
  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (result.canceled) return;
    onPhoto(result.assets[0].uri);
  }

  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <Pressable onPress={pickPhoto} accessibilityLabel="Change profile photo" style={styles.wrapper}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.photo, styles.placeholder]}>
          {initial ? <Text style={styles.initial}>{initial}</Text> : <Ionicons name="person" size={44} color={colors.text} />}
        </View>
      )}
      <View style={styles.badge}>
        <Ionicons name="add" size={18} color="#fff" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: SIZE, height: SIZE },
  photo: { width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  placeholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 52, fontFamily: fonts.display, color: colors.text },
  badge: {
    position: 'absolute', right: -2, bottom: -2, width: BADGE, height: BADGE, borderRadius: BADGE / 2,
    backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.background,
  },
});
