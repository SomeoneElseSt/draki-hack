import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, fonts } from '../../theme';
import { Thread } from './threads';

const PANEL_SHARE = 0.84;
const SLIDE_MS = 260;

type Props = {
  visible: boolean;
  threads: Thread[];
  activeId: string;
  onSelect: (thread: Thread) => void;
  onNewChat: () => void;
  onClose: () => void;
};

function whenLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function lastReply(thread: Thread): string {
  const reply = [...thread.turns].reverse().find((turn) => turn.role === 'assistant' && !turn.failed);
  return reply ? reply.content : '';
}

// Slides in from the left over the whole screen, tab bar included.
export function ThreadsDrawer({ visible, threads, activeId, onSelect, onNewChat, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = width * PANEL_SHARE;
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: SLIDE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      if (!visible) setMounted(false);
    });
  }, [visible, progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-panelWidth, 0] });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable accessibilityLabel="Close chats" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View style={[styles.panel, { width: panelWidth, paddingTop: insets.top + 12, paddingBottom: insets.bottom, transform: [{ translateX }] }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Chats</Text>
          <Pressable accessibilityLabel="New chat" hitSlop={8} onPress={onNewChat} style={({ pressed }) => [styles.newChat, pressed && styles.pressed]}>
            <Ionicons name="add" size={18} color={colors.text} />
            <Text style={styles.newChatText}>New</Text>
          </Pressable>
        </View>
        <FlatList
          data={threads}
          keyExtractor={(thread) => thread.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>No chats yet</Text>}
          renderItem={({ item }) => {
            const active = item.id === activeId;
            return (
              <Pressable onPress={() => onSelect(item)} style={({ pressed }) => [styles.row, active && styles.rowActive, pressed && styles.pressed]}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.rowWhen}>{whenLabel(item.updatedAt)}</Text>
                </View>
                <Text style={styles.rowPreview} numberOfLines={2}>{lastReply(item)}</Text>
              </Pressable>
            );
          }}
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(26,26,26,0.28)' },
  panel: {
    position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colors.background,
    borderTopRightRadius: 32, borderBottomRightRadius: 32,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 4, height: 0 },
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 12 },
  title: { fontSize: 40, fontFamily: fonts.display, color: colors.text },
  newChat: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  newChatText: { fontSize: 15, fontWeight: '600', color: colors.text },
  list: { paddingHorizontal: 12, gap: 4 },
  empty: { color: colors.textMuted, fontSize: 15, paddingHorizontal: 8, paddingTop: 8 },
  row: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, gap: 3 },
  rowActive: { backgroundColor: colors.accentSoft },
  pressed: { opacity: 0.6 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  rowTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.text },
  rowWhen: { fontSize: 13, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  rowPreview: { fontSize: 14, lineHeight: 19, color: colors.textMuted },
});
