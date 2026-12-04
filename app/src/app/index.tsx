import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { demoBeat, demoKey, demoTimeline } from '@/demo/demoSong';
import {
  type Difficulty,
  applyCapo,
  formatChord,
  formatKey,
  romanNumeral,
  simplifyTimeline,
  suggestCapo,
  transposeKey,
  transposeTimeline,
} from '@/music';
import { colors, radius, space } from '@/theme';

const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];

export default function Browse() {
  const [level, setLevel] = useState<Difficulty>('easy');
  const [semitones, setSemitones] = useState(0);

  const chart = useMemo(() => {
    const key = transposeKey(demoKey, semitones);
    const sounding = simplifyTimeline(transposeTimeline(demoTimeline, semitones), level, {
      key,
      beatDuration: demoBeat,
    });
    const capo = level === 'easy' ? suggestCapo(sounding).capo : 0;
    const shapeKey = transposeKey(key, -capo);
    const shapes = applyCapo(sounding, capo);
    return { key, capo, shapeKey, shapes, sounding };
  }, [level, semitones]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Browse</Text>
        <Text style={styles.subtitle}>Engine demo: the same analysis as Easy, Medium and Hard charts.</Text>

        <View style={styles.meta}>
          <Text style={styles.metaText}>Key {formatKey(chart.key)}</Text>
          <Text style={styles.metaText}>100 BPM · 4/4</Text>
          <Text style={[styles.metaText, chart.capo > 0 && styles.metaAccent]}>
            {chart.capo > 0 ? `Capo ${chart.capo}` : 'No capo'}
          </Text>
        </View>

        <View style={styles.segment}>
          {LEVELS.map((l) => (
            <Pressable
              key={l}
              onPress={() => setLevel(l)}
              style={[styles.segmentItem, level === l && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, level === l && styles.segmentTextActive]}>
                {l[0].toUpperCase() + l.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.transpose}>
          <Pressable style={styles.stepper} onPress={() => setSemitones((s) => Math.max(-6, s - 1))}>
            <Text style={styles.stepperText}>−</Text>
          </Pressable>
          <Text style={styles.transposeText}>
            Transpose {semitones > 0 ? `+${semitones}` : semitones}
          </Text>
          <Pressable style={styles.stepper} onPress={() => setSemitones((s) => Math.min(6, s + 1))}>
            <Text style={styles.stepperText}>+</Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          {chart.shapes.map((e, i) => {
            const bars = Math.round((e.end - e.start) / (4 * demoBeat));
            return (
              <View key={`${e.start}-${i}`} style={[styles.cell, { flexBasis: `${Math.min(bars, 4) * 25 - 2}%` }]}>
                <Text style={styles.chord}>{formatChord(e.chord, { key: chart.shapeKey })}</Text>
                <Text style={styles.roman}>{e.chord ? romanNumeral(e.chord, chart.shapeKey) : ''}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space(5), paddingBottom: space(10) },
  title: { color: colors.text, fontSize: 34, fontWeight: '800', marginTop: space(4) },
  subtitle: { color: colors.textMuted, fontSize: 15, marginTop: space(1), marginBottom: space(5) },
  meta: { flexDirection: 'row', gap: space(4), marginBottom: space(4) },
  metaText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  metaAccent: { color: colors.accent },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space(1),
    marginBottom: space(3),
  },
  segmentItem: { flex: 1, paddingVertical: space(2.5), borderRadius: radius.sm, alignItems: 'center' },
  segmentActive: { backgroundColor: colors.accent },
  segmentText: { color: colors.textMuted, fontWeight: '700' },
  segmentTextActive: { color: colors.accentText },
  transpose: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space(1),
    marginBottom: space(5),
  },
  stepper: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepperText: { color: colors.text, fontSize: 22, fontWeight: '600' },
  transposeText: { color: colors.text, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  cell: {
    flexGrow: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    paddingVertical: space(3),
    paddingHorizontal: space(3),
  },
  chord: { color: colors.text, fontSize: 20, fontWeight: '800' },
  roman: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
});
