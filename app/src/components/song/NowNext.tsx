import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ChordDiagram } from '@/components/ChordDiagram';
import { type Chord, type Key, formatChord, guitarVoicings, romanNumeral } from '@/music';
import { colors, radius, space } from '@/theme';

interface Props {
  current: Chord | null;
  next: Chord | null;
  shapeKey: Key | null;
}

/** Big current chord with its diagram, and a preview of the next one. */
export const NowNext = memo(function NowNext({ current, next, shapeKey }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.now}>
        <View style={styles.nowText}>
          <Text style={styles.label}>NOW</Text>
          <Text style={styles.nowChord} numberOfLines={1} adjustsFontSizeToFit>
            {current ? formatChord(current, { key: shapeKey }) : '—'}
          </Text>
          {current && shapeKey && <Text style={styles.roman}>{romanNumeral(current, shapeKey)}</Text>}
        </View>
        {current && <ChordDiagram voicing={guitarVoicings(current)[0]} size={78} active />}
      </View>
      <View style={styles.next}>
        <Text style={styles.label}>NEXT</Text>
        <Text style={styles.nextChord} numberOfLines={1}>
          {next ? formatChord(next, { key: shapeKey }) : '—'}
        </Text>
        {next && <ChordDiagram voicing={guitarVoicings(next)[0]} size={52} />}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: space(2) },
  now: {
    flex: 2.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingLeft: space(4),
    paddingRight: space(2),
    paddingVertical: space(2),
  },
  nowText: { flex: 1 },
  next: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: space(2),
  },
  label: { color: colors.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  nowChord: { color: colors.accent, fontSize: 46, fontWeight: '800', marginTop: -2 },
  roman: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  nextChord: { color: colors.text, fontSize: 22, fontWeight: '800' },
});
