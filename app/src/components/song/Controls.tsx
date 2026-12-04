import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Difficulty } from '@/music';
import { colors, radius, space } from '@/theme';

export type ViewMode = 'lane' | 'grid';

const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];
const RATES = [0.5, 0.75, 1];

interface Props {
  level: Difficulty;
  onLevel: (l: Difficulty) => void;
  transpose: number;
  onTranspose: (n: number) => void;
  capo: number;
  suggestedCapo: number;
  onCapo: (c: number) => void;
  rate: number;
  onRate: (r: number) => void;
  view: ViewMode;
  onView: (v: ViewMode) => void;
}

/** Song settings: level, transpose, capo, speed and view. */
export const Controls = memo(function Controls(p: Props) {
  const capoLabel = p.capo > 0 ? `Capo ${p.capo}` : 'No capo';
  // Capo toggles between off and the suggestion (or cycles 0..7 when no suggestion).
  const nextCapo = p.capo > 0 ? 0 : p.suggestedCapo > 0 ? p.suggestedCapo : 2;

  return (
    <View style={styles.root}>
      <View style={styles.segment}>
        {LEVELS.map((l) => (
          <Pressable key={l} onPress={() => p.onLevel(l)} style={[styles.segItem, p.level === l && styles.segActive]}>
            <Text style={[styles.segText, p.level === l && styles.segTextActive]}>{l[0].toUpperCase() + l.slice(1)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <View style={styles.pill}>
          <Pressable hitSlop={8} onPress={() => p.onTranspose(Math.max(-6, p.transpose - 1))} style={styles.step}>
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={styles.pillText}>{p.transpose === 0 ? 'Key' : p.transpose > 0 ? `+${p.transpose}` : p.transpose}</Text>
          <Pressable hitSlop={8} onPress={() => p.onTranspose(Math.min(6, p.transpose + 1))} style={styles.step}>
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => p.onCapo(nextCapo)} style={[styles.pill, styles.pillButton, p.capo > 0 && styles.pillOn]}>
          <Text style={[styles.pillText, p.capo > 0 && styles.pillTextOn]}>{capoLabel}</Text>
        </Pressable>
        <Pressable
          onPress={() => p.onRate(RATES[(RATES.indexOf(p.rate) + 1) % RATES.length])}
          style={[styles.pill, styles.pillButton, p.rate !== 1 && styles.pillOn]}
        >
          <Text style={[styles.pillText, p.rate !== 1 && styles.pillTextOn]}>{p.rate}×</Text>
        </Pressable>
        <Pressable onPress={() => p.onView(p.view === 'lane' ? 'grid' : 'lane')} style={[styles.pill, styles.pillButton]}>
          <Text style={styles.pillText}>{p.view === 'lane' ? 'Grid' : 'Lane'}</Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: space(2) },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 3 },
  segItem: { flex: 1, paddingVertical: space(2), borderRadius: radius.sm + 2, alignItems: 'center' },
  segActive: { backgroundColor: colors.surfaceRaised },
  segText: { color: colors.textMuted, fontWeight: '700', fontSize: 14 },
  segTextActive: { color: colors.text },
  row: { flexDirection: 'row', gap: space(2) },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  pillButton: { flex: 1 },
  pillOn: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.accent },
  pillText: { color: colors.text, fontWeight: '700', fontSize: 14, minWidth: 36, textAlign: 'center' },
  pillTextOn: { color: colors.accent },
  step: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.text, fontSize: 20, fontWeight: '600' },
});
