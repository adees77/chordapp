import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Difficulty } from '@/music';
import { colors, fonts } from '@/theme';

export type ViewMode = 'lane' | 'grid';

const LEVEL_LABEL: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

interface Props {
  level: Difficulty;
  capo: number;
  /** Key the song sounds in now, e.g. "Bm"; null if unknown. */
  keyName: string | null;
  transpose: number;
  meter: string;
  view: ViewMode;
  onLevel: () => void;
  onCapo: () => void;
  onKey: () => void;
  onView: (v: ViewMode) => void;
}

function Pill({ label, on, caret = true, onPress }: { label: string; on?: boolean; caret?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.pill, on && styles.pillOn]} accessibilityRole="button">
      <Text style={[styles.pillText, on && styles.pillTextOn]} numberOfLines={1}>
        {label}
      </Text>
      {caret && <Ionicons name="chevron-down" size={13} color={colors.textMuted} />}
    </Pressable>
  );
}

/** Level, capo, key, meter and the track/grid switch. */
export const Toolbar = memo(function Toolbar(p: Props) {
  const shift = p.transpose === 0 ? '' : ` ${p.transpose > 0 ? '+' : '−'}${Math.abs(p.transpose)}`;
  const key = p.keyName ? `${p.keyName}${shift}` : `Key${shift || ' 0'}`;
  return (
    <View style={styles.root}>
      <Pill label={LEVEL_LABEL[p.level]} onPress={p.onLevel} />
      <Pill label={p.capo > 0 ? `Capo ${p.capo}` : 'No capo'} on={p.capo > 0} onPress={p.onCapo} />
      <Pill label={key} on={p.transpose !== 0} onPress={p.onKey} />
      <Pill label={p.meter} caret={false} />
      <View style={styles.seg} accessibilityRole="radiogroup">
        {(['lane', 'grid'] as const).map((v) => (
          <Pressable
            key={v}
            onPress={() => p.onView(v)}
            style={[styles.segItem, p.view === v && styles.segOn]}
            accessibilityLabel={v === 'lane' ? 'Track view' : 'Grid view'}
          >
            <Ionicons name={v === 'lane' ? 'pulse' : 'grid-outline'} size={16} color={p.view === v ? colors.text : colors.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: 6 },
  pill: {
    flexGrow: 1,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  pillOn: { borderWidth: 1.5, borderColor: colors.accent },
  pillText: { color: colors.text, fontSize: 13, fontFamily: fonts.bold },
  pillTextOn: { color: colors.accent },
  seg: { width: 72, height: 36, borderRadius: 11, backgroundColor: colors.surface, flexDirection: 'row', padding: 3 },
  segItem: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.surfaceRaised },
});
