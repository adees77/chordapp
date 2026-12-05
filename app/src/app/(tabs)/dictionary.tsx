import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChordDiagram } from '@/components/ChordDiagram';
import { InstrumentSwitch } from '@/components/InstrumentSwitch';
import { positionLabel } from '@/components/song/PositionsSheet';
import {
  type Chord,
  type Key,
  type Quality,
  chordTones,
  formatChord,
  formatNote,
  parseChord,
  spellInKey,
  voicingsFor,
} from '@/music';
import { setPref, usePrefs } from '@/storage/prefs';
import { colors, fonts, radius, space } from '@/theme';

/** Roots as guitarists usually name them: flats for E♭, A♭, B♭; sharps for C♯, F♯. */
const ROOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/** The chords the dictionary offers, each with real guitar shapes (tested in voicings.test.ts). */
const QUALITIES: { q: Quality; chip: string; name: string }[] = [
  { q: 'maj', chip: 'Major', name: 'Major' },
  { q: 'min', chip: 'Minor', name: 'Minor' },
  { q: '7', chip: '7', name: 'Dominant seventh' },
  { q: 'maj7', chip: 'maj7', name: 'Major seventh' },
  { q: 'min7', chip: 'm7', name: 'Minor seventh' },
  { q: 'sus2', chip: 'sus2', name: 'Suspended second' },
  { q: 'sus4', chip: 'sus4', name: 'Suspended fourth' },
  { q: '7sus4', chip: '7sus4', name: 'Seventh, suspended fourth' },
  { q: 'add9', chip: 'add9', name: 'Added ninth' },
  { q: '6', chip: '6', name: 'Major sixth' },
  { q: 'min6', chip: 'm6', name: 'Minor sixth' },
  { q: '9', chip: '9', name: 'Dominant ninth' },
  { q: 'maj9', chip: 'maj9', name: 'Major ninth' },
  { q: 'min9', chip: 'm9', name: 'Minor ninth' },
  { q: 'dim', chip: 'dim', name: 'Diminished' },
  { q: 'dim7', chip: 'dim7', name: 'Diminished seventh' },
  { q: 'm7b5', chip: 'm7♭5', name: 'Half-diminished' },
  { q: 'aug', chip: 'aug', name: 'Augmented' },
  { q: '5', chip: '5', name: 'Power chord' },
];

/** A major key on the root spells the root the usual way (E♭, not D♯). */
const rootKey = (root: number): Key => ({ tonic: root, mode: 'major' });

export default function Dictionary() {
  const [root, setRoot] = useState(0);
  const [quality, setQuality] = useState<Quality>('maj');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const chord: Chord = { root, quality, bass: null };
  const key = rootKey(root);
  const { instrument } = usePrefs();
  const voicings = useMemo(() => voicingsFor({ root, quality, bass: null }, instrument), [root, quality, instrument]);
  const info = QUALITIES.find((x) => x.q === quality)!;
  const tones = chordTones(spellInKey(root, key), quality);

  const search = () => {
    const text = query.trim();
    if (!text) return;
    const found = parseChord(text);
    if (!found) {
      setError(`"${text}" isn't a chord name we know. Try Am, F#m7 or Bbmaj7.`);
      return;
    }
    if (!QUALITIES.some((x) => x.q === found.quality)) {
      setError(`No shapes for ${formatChord(found, { key: rootKey(found.root) })} yet.`);
      return;
    }
    setRoot(found.root);
    setQuality(found.quality);
    setError(null);
    setQuery('');
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.titleRow}>
          <Text style={styles.title}>Chords</Text>
          <InstrumentSwitch value={instrument} onChange={(v) => setPref('instrument', v)} />
        </View>

        <View style={[styles.search, error && styles.searchError]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setError(null);
            }}
            onSubmitEditing={search}
            placeholder="Find a chord, e.g. F#m7"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Chord name"
          />
          {query.length > 0 && (
            <Pressable onPress={search} hitSlop={8} style={styles.go} accessibilityRole="button" accessibilityLabel="Show chord">
              <Ionicons name="arrow-forward" size={18} color={colors.accentText} />
            </Pressable>
          )}
        </View>
        {error && <Text style={styles.error}>{error}</Text>}

        <ChipRow
          items={ROOTS.map((pc) => ({ id: pc, label: formatNote(spellInKey(pc, rootKey(pc))) }))}
          selected={root}
          onSelect={setRoot}
          wide
        />
        <ChipRow items={QUALITIES.map((x) => ({ id: x.q, label: x.chip }))} selected={quality} onSelect={setQuality} />

        <View style={styles.hero}>
          <View style={styles.heroHead}>
            <Text style={styles.name}>{formatChord(chord, { key })}</Text>
            <Text style={styles.kind}>{info.name}</Text>
          </View>
          <View style={styles.tones}>
            {tones.map((t) => (
              <View key={t.degree} style={styles.tone}>
                <Text style={styles.toneNote}>{formatNote(t.note)}</Text>
                <Text style={styles.toneDegree}>{t.degree}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.section}>
          {voicings.length} {voicings.length === 1 ? 'shape' : 'shapes'} · {instrument}
        </Text>
        <View style={styles.grid}>
          {voicings.map((v, i) => (
            <View key={v.frets.join(',')} style={styles.cell}>
              <ChordDiagram voicing={v} size={110} active={i === 0} />
              <Text style={[styles.caption, i === 0 && styles.captionOn]}>{positionLabel(v)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface ChipRowProps<T extends string | number> {
  items: { id: T; label: string }[];
  selected: T;
  onSelect: (id: T) => void;
  wide?: boolean;
}

/** A horizontal row of chips that keeps the selected one in view (after a search, say). */
function ChipRow<T extends string | number>({ items, selected, onSelect, wide }: ChipRowProps<T>) {
  const scroll = useRef<ScrollViewInstance>(null);
  const [xs, setXs] = useState<Partial<Record<T, number>>>({});
  const x = xs[selected];
  useEffect(() => {
    if (x !== undefined) scroll.current?.scrollTo({ x: Math.max(0, x - space(10)), animated: true });
  }, [x]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
      {items.map((it) => {
        const on = it.id === selected;
        return (
          <Pressable
            key={it.id}
            onPress={() => onSelect(it.id)}
            onLayout={(e) => {
              const lx = e.nativeEvent.layout.x;
              setXs((m) => (m[it.id] === lx ? m : { ...m, [it.id]: lx }));
            }}
            style={[styles.chip, wide && styles.chipWide, on && styles.chipOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space(5), paddingBottom: space(10) },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space(4), marginBottom: space(4) },
  title: { color: colors.text, fontSize: 34, fontFamily: fonts.extrabold },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: space(4),
    paddingRight: space(2),
    height: 48,
  },
  searchError: { borderColor: '#E5484D' },
  input: { flex: 1, color: colors.text, fontSize: 16, fontFamily: fonts.medium, height: '100%' },
  go: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#FF8A8D', fontSize: 13, fontFamily: fonts.medium, marginTop: space(2) },
  chipRow: { marginHorizontal: -space(5), marginTop: space(3) },
  chips: { paddingHorizontal: space(5), gap: space(2) },
  chip: {
    height: 36,
    paddingHorizontal: space(4),
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipWide: { minWidth: 46, paddingHorizontal: space(3) },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 15, fontFamily: fonts.semibold },
  chipTextOn: { color: colors.accentText, fontFamily: fonts.bold },
  hero: { marginTop: space(5), backgroundColor: colors.surface, borderRadius: radius.lg, padding: space(5) },
  heroHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space(3) },
  name: { color: colors.text, fontSize: 40, fontFamily: fonts.extrabold },
  kind: { flexShrink: 1, color: colors.textMuted, fontSize: 14, fontFamily: fonts.semibold, textAlign: 'right' },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(4) },
  tone: { minWidth: 48, alignItems: 'center', paddingVertical: space(2), paddingHorizontal: space(2), borderRadius: radius.sm, backgroundColor: colors.bg },
  toneNote: { color: colors.text, fontSize: 17, fontFamily: fonts.bold },
  toneDegree: { color: colors.accent, fontSize: 12, fontFamily: fonts.semibold, marginTop: 2 },
  section: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold, marginTop: space(6), marginBottom: space(3) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space(3) },
  cell: {
    width: '48.5%',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 10,
    borderRadius: radius.lg - 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  caption: { marginTop: 4, color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold },
  captionOn: { color: colors.text },
});
