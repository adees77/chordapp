import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChordDiagram } from '@/components/ChordDiagram';
import { type Chord, type Key, type Voicing, QUALITY_INTERVALS, formatChord, formatNote, spellInKey, voicingsFor } from '@/music';
import { usePrefs } from '@/storage/prefs';
import { colors, fonts, radius } from '@/theme';

interface Props {
  chord: Chord | null;
  shapeKey: Key | null;
  pick: number;
  onPick: (index: number) => void;
  onClose: () => void;
}

/** "Open" for first-position shapes that ring open strings, otherwise the fret it starts at. */
export function positionLabel(v: Voicing) {
  if (v.baseFret === 1 && v.frets.includes(0)) return 'Open';
  const n = v.baseFret;
  const barre = !!v.barre;
  const suffix = n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
  return `${n}${suffix} fret${barre ? ' · barre' : ''}`;
}

/** Bottom sheet with every voicing of one chord. */
export function PositionsSheet({ chord, shapeKey, pick, onPick, onClose }: Props) {
  const { instrument } = usePrefs();
  const voicings = chord ? voicingsFor(chord, instrument) : [];
  const name = chord ? formatChord(chord, { key: shapeKey }) : '';
  const notes = chord
    ? QUALITY_INTERVALS[chord.quality].map((iv) => formatNote(spellInKey(chord.root + iv, shapeKey), { unicode: true })).join(' · ')
    : '';
  return (
    <Modal visible={!!chord} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close positions" />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.head}>
          <Text style={styles.title}>{name}</Text>
          <Text style={styles.notes}>{notes}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.grid}>
          {voicings.map((v, i) => (
            <Pressable
              key={i}
              onPress={() => {
                onPick(i);
                onClose();
              }}
              style={[styles.cell, i === pick && styles.cellOn]}
            >
              <ChordDiagram voicing={v} size={110} active={i === pick} />
              <Text style={[styles.caption, i === pick && styles.captionOn]}>{positionLabel(v)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '78%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 16, marginBottom: 14 },
  title: { color: colors.text, fontSize: 30, fontFamily: fonts.extrabold },
  notes: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: {
    width: '48%',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 10,
    borderRadius: radius.lg - 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  cellOn: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.surfaceRaised },
  caption: { marginTop: 4, color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold },
  captionOn: { color: colors.text },
});
