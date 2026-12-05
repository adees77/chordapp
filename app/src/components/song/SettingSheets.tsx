import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { type Chord, type Key, formatChord, formatKey, transposeChord, transposeKey } from '@/music';
import { colors, fonts } from '@/theme';

import { Sheet } from './Sheet';

const MAX_CAPO = 7;

function chordLine(chords: Chord[], semitones: number, key: Key | null) {
  const k = key ? transposeKey(key, semitones) : null;
  return chords.map((c) => formatChord(transposeChord(c, semitones), { key: k })).join('\u2003'); // em space
}

interface CapoProps {
  visible: boolean;
  /** Main chords as they sound (after any key change). */
  chords: Chord[];
  soundingKey: Key | null;
  capo: number;
  suggested: number;
  onPick: (capo: number) => void;
  onClose: () => void;
}

/** Capo on fret N: the same song with easier shapes. Each row previews the shapes you would play. */
export function CapoSheet({ visible, chords, soundingKey, capo, suggested, onPick, onClose }: CapoProps) {
  return (
    <Sheet
      visible={visible}
      title="Capo"
      hint={`A capo lets you play easier shapes. The song sounds the same: ${chordLine(chords, 0, soundingKey)}.`}
      onClose={onClose}
    >
      <ScrollView contentContainerStyle={styles.list}>
        {Array.from({ length: MAX_CAPO + 1 }, (_, fret) => (
          <Pressable
            key={fret}
            onPress={() => {
              onPick(fret);
              onClose();
            }}
            style={[styles.row, fret === capo && styles.rowOn]}
            accessibilityRole="button"
            accessibilityLabel={`${fret === 0 ? 'No capo' : `Capo on fret ${fret}`}: play ${chordLine(chords, -fret, soundingKey)}`}
          >
            <Text style={[styles.rowLabel, fret === capo && styles.textOn]}>{fret === 0 ? 'No capo' : `Fret ${fret}`}</Text>
            <Text style={styles.rowChords} numberOfLines={1}>
              {chordLine(chords, -fret, soundingKey)}
            </Text>
            {fret === suggested && <Text style={styles.badge}>Easiest</Text>}
          </Pressable>
        ))}
      </ScrollView>
    </Sheet>
  );
}

interface KeyProps {
  visible: boolean;
  /** Main chords as they sound now (with the current key change). */
  chords: Chord[];
  /** Key of the recording. */
  originalKey: Key | null;
  transpose: number;
  onChange: (transpose: number) => void;
  onClose: () => void;
}

/** Move the whole song up or down, to fit a voice. The video keeps playing in the original key. */
export function KeySheet({ visible, chords, originalKey, transpose, onChange, onClose }: KeyProps) {
  const base = chords.map((c) => transposeChord(c, -transpose));
  const now = originalKey ? formatKey(transposeKey(originalKey, transpose)) : null;
  const shift = transpose === 0 ? 'Original key' : `${transpose > 0 ? '+' : '−'}${Math.abs(transpose)} semitone${Math.abs(transpose) === 1 ? '' : 's'}`;
  return (
    <Sheet
      visible={visible}
      title="Key"
      hint="Move the song up or down to fit your voice. The video stays in the original key, so change it when you play without the video."
      onClose={onClose}
    >
      <View style={styles.stepper}>
        <Pressable style={styles.stepBtn} onPress={() => onChange(Math.max(-6, transpose - 1))} accessibilityLabel="Key down">
          <Ionicons name="remove" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.stepMid}>
          {now && <Text style={styles.keyName}>{now}</Text>}
          <Text style={styles.shift}>{shift}</Text>
        </View>
        <Pressable style={styles.stepBtn} onPress={() => onChange(Math.min(6, transpose + 1))} accessibilityLabel="Key up">
          <Ionicons name="add" size={24} color={colors.text} />
        </Pressable>
      </View>
      <Text style={styles.preview}>{chordLine(base, transpose, originalKey)}</Text>
      {transpose !== 0 && (
        <Pressable style={styles.reset} onPress={() => onChange(0)} accessibilityRole="button">
          <Text style={styles.resetText}>
            Back to original{originalKey ? ` (${formatKey(originalKey)})` : ''}
          </Text>
        </Pressable>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  rowOn: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.surfaceRaised },
  rowLabel: { width: 74, color: colors.textMuted, fontSize: 14, fontFamily: fonts.bold },
  textOn: { color: colors.accent },
  rowChords: { flex: 1, color: colors.text, fontSize: 17, fontFamily: fonts.extrabold },
  badge: {
    color: colors.accentText,
    backgroundColor: colors.accent,
    fontSize: 12,
    fontFamily: fonts.bold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  stepper: {
    height: 84,
    borderRadius: 16,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  stepBtn: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  stepMid: { alignItems: 'center' },
  keyName: { color: colors.text, fontSize: 30, fontFamily: fonts.extrabold },
  shift: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold, marginTop: 2 },
  preview: { color: colors.text, fontSize: 18, fontFamily: fonts.extrabold, textAlign: 'center', marginTop: 16 },
  reset: { alignSelf: 'center', marginTop: 16, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.surfaceRaised },
  resetText: { color: colors.accent, fontSize: 14, fontFamily: fonts.bold },
});
