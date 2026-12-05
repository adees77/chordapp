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
  transpose: number;
  meter: string;
  view: ViewMode;
  keyOpen: boolean;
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
  const key = p.transpose === 0 ? 'Key 0' : `Key ${p.transpose > 0 ? '+' : ''}${p.transpose}`;
  return (
    <View style={styles.root}>
      <Pill label={LEVEL_LABEL[p.level]} onPress={p.onLevel} />
      <Pill label={p.capo > 0 ? `Capo ${p.capo}` : 'Capo 0'} on={p.capo > 0} caret={false} onPress={p.onCapo} />
      <Pill label={key} on={p.keyOpen || p.transpose !== 0} caret={false} onPress={p.onKey} />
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

/** Inline stepper shown under the toolbar while the Key pill is open. */
export function KeyStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable hitSlop={8} style={styles.stepBtn} onPress={() => onChange(Math.max(-6, value - 1))} accessibilityLabel="Key down">
        <Ionicons name="remove" size={20} color={colors.text} />
      </Pressable>
      <Text style={styles.stepText}>{value === 0 ? 'Original key' : `${value > 0 ? '+' : ''}${value} semitone${Math.abs(value) === 1 ? '' : 's'}`}</Text>
      <Pressable hitSlop={8} style={styles.stepBtn} onPress={() => onChange(Math.min(6, value + 1))} accessibilityLabel="Key up">
        <Ionicons name="add" size={20} color={colors.text} />
      </Pressable>
    </View>
  );
}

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
  stepper: {
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.text, fontSize: 14, fontFamily: fonts.bold },
});
