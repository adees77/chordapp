import { memo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChordDiagram } from '@/components/ChordDiagram';
import { type Chord, type Key, formatChord, guitarVoicings, sameChord } from '@/music';
import { colors, radius, space } from '@/theme';

interface Props {
  palette: Chord[];
  current: Chord | null;
  shapeKey: Key | null;
}

/** All chords of the song. Tap a diagram to cycle through its positions. */
export const DiagramStrip = memo(function DiagramStrip({ palette, current, shapeKey }: Props) {
  const [positions, setPositions] = useState<Record<string, number>>({});
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.content}>
      {palette.map((chord) => {
        const name = formatChord(chord, { key: shapeKey });
        const voicings = guitarVoicings(chord);
        const pos = (positions[name] ?? 0) % voicings.length;
        const active = sameChord(chord, current);
        return (
          <Pressable
            key={name}
            onPress={() => setPositions((p) => ({ ...p, [name]: pos + 1 }))}
            style={[styles.item, active && styles.itemActive]}
          >
            <Text style={[styles.name, active && styles.nameActive]}>{name}</Text>
            <ChordDiagram voicing={voicings[pos]} size={58} active={active} />
            <View style={styles.dots}>
              {voicings.slice(0, 4).map((_, i) => (
                <View key={i} style={[styles.dot, i === pos && styles.dotOn]} />
              ))}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  content: { gap: space(2), paddingHorizontal: space(4) },
  item: { alignItems: 'center', paddingVertical: space(2), paddingHorizontal: space(1), borderRadius: radius.md, backgroundColor: colors.surface },
  itemActive: { backgroundColor: colors.surfaceRaised },
  name: { color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: -4 },
  nameActive: { color: colors.accent },
  dots: { flexDirection: 'row', gap: 3, marginTop: 2 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.textMuted },
});
