import { memo, useEffect, useRef } from "react";
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { BeatCell } from "@/song/useChart";
import { type Key, formatChord, romanNumeral } from "@/music";
import { colors, fonts, radius, space } from "@/theme";

const ROW_HEIGHT = 58;

interface Props {
  bars: BeatCell[][];
  /** [bar, beat] currently playing, or null before the first downbeat. */
  position: [number, number] | null;
  shapeKey: Key | null;
  onSeek: (time: number) => void;
}

/** One row per bar, one cell per beat; chord names where the harmony changes. */
export const BeatGrid = memo(function BeatGrid({
  bars,
  position,
  shapeKey,
  onSeek,
}: Props) {
  const scroll = useRef<ScrollViewInstance>(null);
  const bar = position?.[0] ?? 0;

  useEffect(() => {
    // Keep the playing bar in the upper third of the view.
    scroll.current?.scrollTo({
      y: Math.max(0, (bar - 1) * ROW_HEIGHT),
      animated: true,
    });
  }, [bar]);

  return (
    <ScrollView
      ref={scroll}
      onContentSizeChange={() =>
        scroll.current?.scrollTo({
          y: Math.max(0, (bar - 1) * ROW_HEIGHT),
          animated: false,
        })
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {bars.map((cells, b) => (
        <Row
          key={b}
          index={b}
          cells={cells}
          activeBeat={position && position[0] === b ? position[1] : -1}
          shapeKey={shapeKey}
          onSeek={onSeek}
        />
      ))}
    </ScrollView>
  );
});

const Row = memo(function Row({
  index,
  cells,
  activeBeat,
  shapeKey,
  onSeek,
}: {
  index: number;
  cells: BeatCell[];
  activeBeat: number;
  shapeKey: Key | null;
  onSeek: (t: number) => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.barNumber}>{index + 1}</Text>
      {cells.map((c, i) => {
        const active = i === activeBeat;
        return (
          <Pressable
            key={i}
            onPress={() => onSeek(c.time)}
            style={[
              styles.cell,
              active && styles.cellActive,
              c.change && styles.cellChange,
            ]}
          >
            {c.change && c.chord && (
              <>
                <Text
                  numberOfLines={1}
                  style={[styles.chord, active && styles.textActive]}
                >
                  {formatChord(c.chord, { key: shapeKey })}
                </Text>
                {shapeKey && (
                  <Text style={[styles.roman, active && styles.textActive]}>
                    {romanNumeral(c.chord, shapeKey)}
                  </Text>
                )}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: space(4) },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    height: ROW_HEIGHT,
    gap: 3,
    paddingVertical: 2,
  },
  barNumber: {
    width: 22,
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: fonts.semibold,
    paddingTop: 6,
    textAlign: "right",
    marginRight: 4,
  },
  cell: {
    flex: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: 6,
    paddingTop: 6,
  },
  cellChange: { backgroundColor: colors.surfaceRaised },
  cellActive: { backgroundColor: colors.accent },
  chord: { color: colors.text, fontFamily: fonts.extrabold, fontSize: 17 },
  roman: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 11,
    marginTop: 1,
  },
  textActive: { color: colors.accentText },
});
