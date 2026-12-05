import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { ChordDiagram } from '@/components/ChordDiagram';
import { type Chord, type Key, formatChord, sameChord, voicingsFor } from '@/music';
import { usePrefs } from '@/storage/prefs';
import { colors, fonts, radius } from '@/theme';

interface Props {
  palette: Chord[];
  current: Chord | null;
  shapeKey: Key | null;
  /** Chosen voicing index per chord name. */
  picks: Record<string, number>;
  positions: boolean;
  onPositions: (on: boolean) => void;
  onOpen: (chord: Chord) => void;
  size?: number;
  compact?: boolean;
}

/** Every chord of the song as a diagram card; the playing one is highlighted. */
export const ChordCards = memo(function ChordCards(p: Props) {
  const size = p.size ?? 80;
  const { instrument } = usePrefs();
  return (
    <View>
      {!p.compact && (
        <View style={styles.head}>
          <Text style={styles.title}>Chords</Text>
          <View style={styles.toggle}>
            <Text style={styles.toggleText}>Positions</Text>
            <Switch
              value={p.positions}
              onValueChange={p.onPositions}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor={p.positions ? colors.accentText : colors.text}
              style={{ transform: [{ scale: 0.8 }] }}
            />
          </View>
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {p.palette.map((chord) => {
          const name = formatChord(chord, { key: p.shapeKey });
          const voicings = voicingsFor(chord, instrument);
          const pick = Math.min(p.picks[name] ?? 0, voicings.length - 1);
          const on = sameChord(chord, p.current);
          return (
            <Pressable
              key={name}
              onPress={p.positions ? () => p.onOpen(chord) : undefined}
              style={[styles.card, { width: size + 6 }, on && styles.cardOn]}
              accessibilityLabel={`${name} chord`}
            >
              <Text style={[styles.name, p.compact && styles.nameCompact, on && styles.nameOn]}>{name}</Text>
              <ChordDiagram voicing={voicings[pick]} size={size} active={on} fingers={!p.compact} />
              {p.positions && !p.compact && (
                <View style={styles.count}>
                  <Text style={styles.countText}>
                    {pick + 1}/{voicings.length}
                  </Text>
                  <Ionicons name="chevron-forward" size={11} color={colors.textMuted} />
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 6 },
  title: { color: colors.text, fontSize: 15, fontFamily: fonts.bold },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  toggleText: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold },
  row: { gap: 7, paddingHorizontal: 16 },
  card: { alignItems: 'center', paddingTop: 12, paddingBottom: 10, borderRadius: radius.md + 2, backgroundColor: colors.surface },
  cardOn: { backgroundColor: colors.surfaceRaised, borderWidth: 1.5, borderColor: colors.accent },
  name: { color: colors.text, fontSize: 21, fontFamily: fonts.extrabold },
  nameCompact: { fontSize: 15 },
  nameOn: { color: colors.accent },
  count: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 },
  countText: { color: colors.textMuted, fontSize: 11, fontFamily: fonts.semibold },
});
