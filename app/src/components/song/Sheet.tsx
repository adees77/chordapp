import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  /** One or two lines that say what the control does. */
  hint: string;
  onClose: () => void;
  children: ReactNode;
}

/** Bottom sheet with a title and a short explanation, used by the toolbar settings. */
export function Sheet({ visible, title, hint, onClose, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={`Close ${title}`} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '82%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border },
  title: { color: colors.text, fontSize: 26, fontFamily: fonts.extrabold, marginTop: 16 },
  hint: { color: colors.textMuted, fontSize: 14, lineHeight: 20, fontFamily: fonts.medium, marginTop: 6, marginBottom: 16 },
});
