import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Linking, Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';

import { InstrumentSwitch } from '@/components/InstrumentSwitch';
import { setPref, usePrefs } from '@/storage/prefs';
import { colors, fonts, radius } from '@/theme';

import { Sheet } from './Sheet';

interface Props {
  visible: boolean;
  title: string;
  youtubeId: string;
  /** Plain-text chord chart of the song as currently set (level, key, capo). */
  sheet: () => string;
  onClose: () => void;
}

/** The song screen's "…" menu: share the chords, open the video, left-handed diagrams. */
export function MoreSheet({ visible, title, youtubeId, sheet, onClose }: Props) {
  const { leftHanded, instrument } = usePrefs();

  const share = async () => {
    onClose();
    try {
      await Share.share({ title, message: sheet() });
    } catch {
      // Sharing is not available (some browsers) or was cancelled.
    }
  };
  const openVideo = () => {
    onClose();
    void Linking.openURL(`https://www.youtube.com/watch?v=${youtubeId}`);
  };

  return (
    <Sheet visible={visible} title={title} hint="The shared chord sheet follows your level, key and capo." onClose={onClose}>
      <View style={styles.list}>
        <Row icon="share-outline" label="Share chord sheet" note="As text, to paste anywhere" onPress={share} />
        <Row icon="logo-youtube" label="Open on YouTube" onPress={openVideo} />
        <View style={styles.row}>
          <Ionicons name="musical-notes-outline" size={22} color={colors.text} />
          <View style={styles.text}>
            <Text style={styles.label}>Instrument</Text>
          </View>
          <InstrumentSwitch value={instrument} onChange={(v) => setPref('instrument', v)} />
        </View>
        <View style={styles.row}>
          <Ionicons name="hand-left-outline" size={22} color={colors.text} />
          <View style={styles.text}>
            <Text style={styles.label}>Left-handed diagrams</Text>
            <Text style={styles.note}>Mirrors every chord box in the app</Text>
          </View>
          <Switch
            value={leftHanded}
            onValueChange={(v) => setPref('leftHanded', v)}
            trackColor={{ true: colors.accent, false: colors.border }}
            thumbColor={colors.text}
            accessibilityLabel="Left-handed diagrams"
          />
        </View>
      </View>
    </Sheet>
  );
}

function Row({ icon, label, note, onPress }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; note?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} accessibilityRole="button">
      <Ionicons name={icon} size={22} color={colors.text} />
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {note && <Text style={styles.note}>{note}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
  },
  rowPressed: { backgroundColor: colors.surfaceRaised },
  text: { flex: 1 },
  label: { color: colors.text, fontSize: 16, fontFamily: fonts.semibold },
  note: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.medium, marginTop: 2 },
});
